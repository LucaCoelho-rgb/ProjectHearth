import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOOP } from '../data/balance';
import { SIMULATION } from '../data/simulation';
import { applyAction } from './actions';
import { isPhaseAdvance } from './clock';
import { createEngine } from './engine';
import { advance, step } from './loop';
import { createMemoryStorage, createSaveFile, encodeExport } from './save';
import { selectPhaseTransition, selectStartMenu } from './selectors';
import { createInitialState, type GameState } from './state';

const exportOf = (state: GameState) => encodeExport(createSaveFile(state, 0));

/** Dia 1 rodando, a `left` segundos do anoitecer. */
const nearNight = (left: number): GameState => {
  const s = createInitialState(1);
  return { ...s, isPaused: false, clock: { ...s.clock, phaseRemaining: left } };
};

describe('isPhaseAdvance', () => {
  const day1 = createInitialState(1).clock;
  const night1 = { ...day1, phase: 'night' as const };
  it('Dia → Noite do mesmo dia e Noite → Dia seguinte contam', () => {
    expect(isPhaseAdvance(day1, night1)).toBe(true);
    expect(isPhaseAdvance(night1, { ...day1, dayNumber: 2 })).toBe(true);
  });
  it('mesma fase, reset ou import não contam', () => {
    expect(isPhaseAdvance(day1, { ...day1, phaseRemaining: 1 })).toBe(false);
    expect(isPhaseAdvance({ ...night1, dayNumber: 5 }, day1)).toBe(false);
    expect(isPhaseAdvance(day1, { ...night1, dayNumber: 4 })).toBe(false);
  });
});

describe('parada na virada de fase', () => {
  it('step com stopAtPhaseChange para no anoitecer e descarta o resto do dt', () => {
    const s = step(nearNight(0.3), 1, SIMULATION, { stopAtPhaseChange: true });
    expect(s.clock.phase).toBe('night');
    expect(s.clock.phaseRemaining).toBe(SIMULATION.clock.phases.night.durationSeconds);
    expect(s.elapsedSeconds).toBeCloseTo(0.3);
    expect(s.defense.combat).not.toBeNull(); // a noite começou de verdade
  });

  it('sem a opção, o step segue como antes', () => {
    const s = step(nearNight(0.3), 1, SIMULATION);
    expect(s.clock.phaseRemaining).toBeCloseTo(SIMULATION.clock.phases.night.durationSeconds - 0.7);
    expect(s.elapsedSeconds).toBeCloseTo(1);
  });

  it('advance também para no sub-passo da virada', () => {
    const s = advance(nearNight(0.25), 1, SIMULATION, LOOP, { stopAtPhaseChange: true });
    expect(s.clock.phase).toBe('night');
    expect(s.elapsedSeconds).toBeCloseTo(0.25);
  });
});

describe('engine: menu e aviso de transição', () => {
  afterEach(() => void vi.useRealTimers());

  const setup = (state?: GameState) => {
    vi.useFakeTimers();
    let t = 0;
    const storage = createMemoryStorage();
    const engine = createEngine({ simulation: SIMULATION, loop: LOOP, storage, now: () => t, newSeed: () => 7 });
    if (state) engine.command({ type: 'importSave', payload: exportOf(state) });
    engine.start();
    const wait = (ms: number) => {
      for (let i = 0; i < ms / 100; i++) {
        t += 100;
        vi.advanceTimersByTime(100);
      }
    };
    return { engine, wait };
  };

  it('segura o tempo enquanto houver um motivo de pausa da UI', () => {
    const { engine, wait } = setup();
    engine.dispatch({ type: 'setPaused', paused: false });
    engine.setHold('menu', true);
    wait(2000);
    expect(engine.getSnapshot().elapsedSeconds).toBe(0);
    engine.setHold('menu', false);
    wait(1000);
    expect(engine.getSnapshot().elapsedSeconds).toBeCloseTo(1);
    engine.stop();
  });

  it('para o tempo por transitionSeconds ao anoitecer e depois continua', () => {
    const { engine, wait } = setup(nearNight(0.5));
    wait(1000);
    const atNight = engine.getSnapshot();
    expect(atNight.clock.phase).toBe('night');
    expect(atNight.clock.phaseRemaining).toBe(SIMULATION.clock.phases.night.durationSeconds);
    wait(LOOP.transitionSeconds * 1000 - 500); // ainda dentro do aviso
    expect(engine.getSnapshot().clock).toEqual(atNight.clock);
    wait(1000);
    expect(engine.getSnapshot().clock.phaseRemaining).toBeLessThan(SIMULATION.clock.phases.night.durationSeconds);
    engine.stop();
  });

  it('pular para a Noite também mostra o aviso', () => {
    const { engine, wait } = setup(nearNight(30));
    engine.dispatch({ type: 'skipToNight' });
    const atNight = engine.getSnapshot().clock;
    wait(LOOP.transitionSeconds * 1000 - 200);
    expect(engine.getSnapshot().clock).toEqual(atNight);
    engine.stop();
  });

  it('hard reset no meio da noite não dispara o aviso', () => {
    const night = applyAction(nearNight(30), { type: 'skipToNight' }, SIMULATION).state;
    const { engine, wait } = setup(night);
    engine.dispatch({ type: 'hardReset' });
    engine.dispatch({ type: 'setPaused', paused: false });
    wait(1000);
    expect(engine.getSnapshot().elapsedSeconds).toBeCloseTo(1);
    engine.stop();
  });
});

describe('seletores do menu', () => {
  it('partida nova: só Nova partida, sem confirmação nem reset', () => {
    expect(selectStartMenu(createInitialState(1), SIMULATION)).toEqual({
      canContinue: false,
      confirmNewGame: false,
      newGameResets: false,
      dayNumber: 1,
      prestigePoints: 0,
      pendingPrestige: 0,
    });
  });

  it('partida em andamento: Continuar e Nova partida com confirmação', () => {
    const s = { ...createInitialState(1), elapsedSeconds: 12 };
    expect(selectStartMenu(s, SIMULATION)).toMatchObject({
      canContinue: true,
      confirmNewGame: true,
      newGameResets: true,
    });
  });

  it('partida perdida: sem Continuar, Nova partida zera sem perguntar', () => {
    const s = createInitialState(1);
    const lost = { ...s, elapsedSeconds: 500, defense: { ...s.defense, defeated: true } };
    expect(selectStartMenu(lost, SIMULATION)).toMatchObject({
      canContinue: false,
      confirmNewGame: false,
      newGameResets: true,
    });
  });

  it('mostra o saldo de prestígio e quanto a partida atual vira ao começar outra', () => {
    const s = createInitialState(1);
    s.meta = { ...s.meta, prestigePoints: 9 };
    const played = { ...s, elapsedSeconds: 50, defense: { ...s.defense, nightsSurvived: 8 } };
    // 8 × 100 = 800 → ⌊√16⌋ = 4 PP
    expect(selectStartMenu(played, SIMULATION)).toMatchObject({ prestigePoints: 9, pendingPrestige: 4 });
  });

  it('texto do aviso de transição', () => {
    const s = createInitialState(1);
    expect(selectPhaseTransition({ ...s, clock: { ...s.clock, phase: 'night', dayNumber: 3 } })).toEqual({
      phase: 'night',
      title: 'Noite 3',
      subtitle: 'Os inimigos se aproximam',
    });
    expect(selectPhaseTransition({ ...s, clock: { ...s.clock, dayNumber: 4 } })).toMatchObject({
      title: 'Amanhece',
      subtitle: 'Dia 4',
    });
  });
});

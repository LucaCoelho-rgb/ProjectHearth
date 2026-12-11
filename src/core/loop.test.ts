import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOOP, SIMULATION } from '../data/balance';
import { applyAction } from './actions';
import { countItem, countUsedSlots } from './inventory';
import { advance, createEngine, step } from './loop';
import { SAVE_STORAGE_KEY, createMemoryStorage, deserialize } from './save';
import { createInitialState, type GameState } from './state';

/** Estado rodando (despausado) com `hunters` Caçadores e `gatherers` Coletores. */
const running = (hunters: number, gatherers = 0, seed = 1): GameState => {
  let s: GameState = { ...createInitialState(seed), isPaused: false, resources: { gold: 10_000 } };
  for (let i = 0; i < hunters; i++) s = applyAction(s, { type: 'buyGenerator', generatorId: 'hunter' }, SIMULATION).state;
  for (let i = 0; i < gatherers; i++) s = applyAction(s, { type: 'buyGenerator', generatorId: 'gatherer' }, SIMULATION).state;
  return s;
};

describe('step', () => {
  it('o Dia 1 começa pausado e nada avança', () => {
    const s = createInitialState();
    expect(step(s, 10, SIMULATION)).toBe(s);
  });

  it('alterna Dia (60s) → Noite (30s) → Dia', () => {
    let s = running(0);
    s = step(s, 60, SIMULATION);
    expect(s.clock.phase).toBe('night');
    s = step(s, 30, SIMULATION);
    expect(s.clock).toEqual({ phase: 'day', phaseRemaining: 60, dayNumber: 2 });
  });

  it('Caçador + Coletor: a 1ª entrega é Carne Comum + Ervas', () => {
    const s = step(running(1, 1), 6, SIMULATION);
    expect(countItem(s.inventory, 'carne', 'comum')).toBeGreaterThanOrEqual(1);
    expect(countItem(s.inventory, 'ervas', 'comum')).toBeGreaterThanOrEqual(1);
    expect(s.stats.itemsCollected).toBe(2);
  });

  it('um Caçador entrega entre 10 e 20 itens num Dia de 60s', () => {
    const s = step(running(1), 60, SIMULATION);
    expect(s.stats.itemsCollected).toBeGreaterThanOrEqual(10);
    expect(s.stats.itemsCollected).toBeLessThanOrEqual(20);
  });

  it('não coleta durante a Noite', () => {
    const night = step(running(5, 5), 60, SIMULATION);
    const after = step(night, 20, SIMULATION);
    expect(after.inventory).toEqual(night.inventory);
    expect(after.generators).toEqual(night.generators);
  });

  it('estoque lota e o excedente é perdido', () => {
    const s = step(running(20, 20), 60 * 3 + 30 * 2, SIMULATION);
    expect(countUsedSlots(s.inventory)).toBe(20);
    expect(s.stats.itemsLost).toBeGreaterThan(0);
    for (const slot of s.inventory) expect(slot!.quantity).toBeLessThanOrEqual(10);
  });

  it('é determinístico pela semente e não muta a entrada', () => {
    const start = running(2, 2);
    const snapshot = structuredClone(start);
    expect(step(start, 37.3, SIMULATION)).toEqual(step(start, 37.3, SIMULATION));
    expect(start).toEqual(snapshot);
  });

  it('um passo grande e vários pequenos dão o mesmo resultado', () => {
    const start = running(3, 3);
    const big = step(start, 45, SIMULATION);
    let small = start;
    for (let i = 0; i < 450; i++) small = step(small, 0.1, SIMULATION);
    expect(small.stats).toEqual(big.stats);
    expect(small.inventory).toEqual(big.inventory);
  });
});

describe('advance', () => {
  it('limita o dt a maxDtSeconds (troca de aba)', () => {
    const s = advance(running(1), 3600, SIMULATION, LOOP);
    expect(s.elapsedSeconds).toBeCloseTo(LOOP.maxDtSeconds);
  });

  it('ignora dt negativo', () => {
    const start = running(1);
    expect(advance(start, -5, SIMULATION, LOOP)).toBe(start);
  });
});

describe('engine', () => {
  afterEach(() => void vi.useRealTimers());

  const make = (storage = createMemoryStorage(), extra: { now?: () => number } = {}) =>
    createEngine({ simulation: SIMULATION, loop: LOOP, storage, wallClock: () => 1234, newSeed: () => 99, ...extra });

  it('começa pausado; despausado avança com dt real, coleta e faz autosave', () => {
    vi.useFakeTimers();
    let t = 0;
    const storage = createMemoryStorage();
    const engine = make(storage, { now: () => t });
    engine.dispatch({ type: 'buyGenerator', generatorId: 'hunter' });
    engine.start();
    for (let i = 0; i < 10; i++) {
      t += 100;
      vi.advanceTimersByTime(100);
    }
    expect(engine.getSnapshot().elapsedSeconds).toBe(0);

    engine.dispatch({ type: 'setPaused', paused: false });
    for (let i = 0; i < 100; i++) {
      t += 100;
      vi.advanceTimersByTime(100);
    }
    const s = engine.getSnapshot();
    expect(s.elapsedSeconds).toBeCloseTo(10);
    expect(countItem(s.inventory, 'carne', 'comum')).toBeGreaterThanOrEqual(1);

    const saved = deserialize(storage.read(SAVE_STORAGE_KEY) ?? '');
    expect(saved.ok && saved.save.savedAt).toBe(1234);
    engine.stop();
  });

  it('carrega o save existente ao criar', () => {
    const storage = createMemoryStorage();
    const first = make(storage);
    first.dispatch({ type: 'buyGenerator', generatorId: 'hunter' });
    first.command({ type: 'saveNow' });
    expect(make(storage).getSnapshot().generators.hunter.owned).toBe(1);
  });

  it('save da Fase 1 (schema 1) é descartado sem aviso: partida nova', () => {
    const v1 = JSON.stringify({
      schemaVersion: 1,
      savedAt: 1,
      state: {
        schemaVersion: 1,
        resources: { ingredients: 50, gold: 999 },
        generators: { hunter: { owned: 3 }, waiter: { owned: 2 } },
        clock: { phase: 'day', phaseRemaining: 10, dayNumber: 7 },
        elapsedSeconds: 500,
      },
    });
    const engine = make(createMemoryStorage({ [SAVE_STORAGE_KEY]: v1 }));
    expect(engine.getSnapshot()).toEqual(createInitialState(99));
  });

  it('hard reset limpa o progresso salvo', () => {
    const storage = createMemoryStorage();
    const engine = make(storage);
    engine.dispatch({ type: 'buyGenerator', generatorId: 'hunter' });
    engine.command({ type: 'saveNow' });
    engine.dispatch({ type: 'hardReset' });
    const reloaded = make(storage).getSnapshot();
    expect(reloaded.generators.hunter.owned).toBe(0);
    expect(reloaded.resources.gold).toBe(20);
  });

  it('exporta e importa entre engines', () => {
    const a = make();
    a.dispatch({ type: 'buyGenerator', generatorId: 'gatherer' });
    const exported = a.command({ type: 'exportSave' });
    if (exported.type !== 'exported') throw new Error('esperava export');
    const b = make();
    const imported = b.command({ type: 'importSave', payload: exported.payload });
    expect(imported.type === 'imported' && imported.result.ok).toBe(true);
    expect(b.getSnapshot()).toEqual(a.getSnapshot());
  });

  it('import inválido não altera o estado', () => {
    const engine = make();
    const before = engine.getSnapshot();
    const r = engine.command({ type: 'importSave', payload: 'não é base64!' });
    expect(r).toEqual({ type: 'imported', result: { ok: false, error: 'invalid-base64' } });
    expect(engine.getSnapshot()).toBe(before);
  });
});

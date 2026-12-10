import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOOP, SIMULATION } from '../data/balance';
import { advance, createEngine, step } from './loop';
import { SAVE_STORAGE_KEY, createMemoryStorage, deserialize } from './save';
import { createInitialState, type GameState } from './state';

const withGenerators = (hunter: number, waiter: number): GameState => ({
  ...createInitialState(),
  resources: { ingredients: 0, gold: 0 },
  generators: { hunter: { owned: hunter }, waiter: { owned: waiter } },
});

describe('step', () => {
  it('alterna Dia → Noite → Dia', () => {
    let s = createInitialState();
    s = step(s, 30, SIMULATION);
    expect(s.clock.phase).toBe('night');
    s = step(s, 15, SIMULATION);
    expect(s.clock).toEqual({ phase: 'day', phaseRemaining: 30, dayNumber: 2 });
  });

  it('não produz durante a Noite', () => {
    const night = step(withGenerators(5, 0), 30, SIMULATION);
    const after = step(night, 10, SIMULATION);
    expect(after.resources).toEqual(night.resources);
  });

  it('dt grande não pula a fronteira de fase: produz só a parte do Dia', () => {
    // 40s a partir do início: 30s de Dia + 10s de Noite.
    const s = step(withGenerators(1, 0), 40, SIMULATION);
    expect(s.resources.ingredients).toBeCloseTo(30);
    expect(s.clock).toEqual({ phase: 'night', phaseRemaining: 5, dayNumber: 1 });
    expect(s.elapsedSeconds).toBe(40);
  });

  it('dt de vários ciclos conta cada Dia separadamente', () => {
    // 2 ciclos completos (90s) = 60s de Dia.
    const s = step(withGenerators(1, 0), 90, SIMULATION);
    expect(s.resources.ingredients).toBeCloseTo(60);
    expect(s.clock.dayNumber).toBe(3);
  });

  it('é determinístico e não muta a entrada', () => {
    const start = withGenerators(2, 1);
    const snapshot = structuredClone(start);
    expect(step(start, 12.3, SIMULATION)).toEqual(step(start, 12.3, SIMULATION));
    expect(start).toEqual(snapshot);
  });
});

describe('advance', () => {
  it('limita o dt a maxDtSeconds (troca de aba)', () => {
    const s = advance(withGenerators(1, 0), 3600, SIMULATION, LOOP);
    expect(s.elapsedSeconds).toBeCloseTo(LOOP.maxDtSeconds);
    expect(s.resources.ingredients).toBeCloseTo(1);
  });

  it('ignora dt negativo', () => {
    const start = withGenerators(1, 0);
    expect(advance(start, -5, SIMULATION, LOOP)).toBe(start);
  });
});

describe('engine', () => {
  afterEach(() => void vi.useRealTimers());

  it('avança com dt real, faz autosave e respeita a ordem Caçador → Garçom', () => {
    vi.useFakeTimers();
    let t = 0;
    const storage = createMemoryStorage();
    const engine = createEngine({
      simulation: SIMULATION,
      loop: LOOP,
      storage,
      now: () => t,
      wallClock: () => 1234,
    });
    engine.dispatch({ type: 'buyGenerator', generatorId: 'hunter' });
    engine.dispatch({ type: 'buyGenerator', generatorId: 'waiter' });
    expect(engine.getSnapshot().resources.gold).toBe(0);

    const seen: number[] = [];
    engine.subscribe((s) => seen.push(s.elapsedSeconds));
    engine.start();
    for (let i = 0; i < 100; i++) {
      t += 100;
      vi.advanceTimersByTime(100);
    }
    const s = engine.getSnapshot();
    expect(s.elapsedSeconds).toBeCloseTo(10);
    expect(s.resources.gold).toBeCloseTo(10);
    expect(seen).toHaveLength(100);

    const saved = deserialize(storage.read(SAVE_STORAGE_KEY) ?? '');
    expect(saved.ok && saved.save.savedAt).toBe(1234);
    engine.stop();
  });

  it('carrega o save existente ao criar', () => {
    const storage = createMemoryStorage();
    const first = createEngine({ simulation: SIMULATION, loop: LOOP, storage });
    first.dispatch({ type: 'buyGenerator', generatorId: 'hunter' });
    first.command({ type: 'saveNow' });

    const second = createEngine({ simulation: SIMULATION, loop: LOOP, storage });
    expect(second.getSnapshot().generators.hunter.owned).toBe(1);
  });

  it('hard reset limpa o progresso salvo', () => {
    const storage = createMemoryStorage();
    const engine = createEngine({ simulation: SIMULATION, loop: LOOP, storage });
    engine.dispatch({ type: 'buyGenerator', generatorId: 'hunter' });
    engine.command({ type: 'saveNow' });
    engine.dispatch({ type: 'hardReset' });

    const reloaded = createEngine({ simulation: SIMULATION, loop: LOOP, storage });
    expect(reloaded.getSnapshot()).toEqual(createInitialState());
  });

  it('exporta e importa entre engines', () => {
    const a = createEngine({ simulation: SIMULATION, loop: LOOP, storage: createMemoryStorage() });
    a.dispatch({ type: 'buyGenerator', generatorId: 'waiter' });
    const exported = a.command({ type: 'exportSave' });
    if (exported.type !== 'exported') throw new Error('esperava export');

    const b = createEngine({ simulation: SIMULATION, loop: LOOP, storage: createMemoryStorage() });
    const imported = b.command({ type: 'importSave', payload: exported.payload });
    expect(imported.type === 'imported' && imported.result.ok).toBe(true);
    expect(b.getSnapshot()).toEqual(a.getSnapshot());
  });

  it('import inválido não altera o estado', () => {
    const engine = createEngine({ simulation: SIMULATION, loop: LOOP, storage: createMemoryStorage() });
    const before = engine.getSnapshot();
    const r = engine.command({ type: 'importSave', payload: 'não é base64!' });
    expect(r).toEqual({ type: 'imported', result: { ok: false, error: 'invalid-base64' } });
    expect(engine.getSnapshot()).toBe(before);
  });
});

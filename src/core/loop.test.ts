import { afterEach, describe, expect, it, vi } from 'vitest';
import { LOOP } from '../data/balance';
import { SIMULATION } from '../data/simulation';
import { applyAction } from './actions';
import { addItem, countItem, countUsedSlots } from './inventory';
import { createEngine } from './engine';
import { advance, step } from './loop';
import { SAVE_BACKUP_KEY, SAVE_STORAGE_KEY, createMemoryStorage, deserialize } from './save';
import { createInitialState, SCHEMA_VERSION, type GameState } from './state';

/** Estado rodando (despausado) com `hunters` Caçadores e `gatherers` Coletores. */
const running = (hunters: number, gatherers = 0, seed = 1): GameState => {
  let s: GameState = { ...createInitialState(seed), isPaused: false, resources: { gold: 10_000 } };
  for (let i = 0; i < hunters; i++)
    s = applyAction(s, { type: 'buyGenerator', generatorId: 'hunter' }, SIMULATION).state;
  for (let i = 0; i < gatherers; i++)
    s = applyAction(s, { type: 'buyGenerator', generatorId: 'gatherer' }, SIMULATION).state;
  return s;
};

const act = (s: GameState, a: Parameters<typeof applyAction>[1]) => {
  const r = applyAction(s, a, SIMULATION);
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

describe('step', () => {
  it('o Dia 1 começa pausado e nada avança', () => {
    const s = createInitialState();
    expect(step(s, 10, SIMULATION)).toBe(s);
  });

  it('alterna Dia (60s) → Noite (teto de 45s sem ninguém para vencer a onda) → Dia', () => {
    let s = running(0);
    s = step(s, 60, SIMULATION);
    expect(s.clock.phase).toBe('night');
    s = step(s, 44, SIMULATION);
    expect(s.clock.phase).toBe('night');
    s = step(s, 1, SIMULATION);
    expect(s.clock).toEqual({ phase: 'day', phaseRemaining: 60, dayNumber: 2 });
  });

  it('reputação conta cada venda a cliente e a herói', () => {
    let s = running(0);
    s.heroes.guaranteedDone = true;
    s.inventory = addItem(s.inventory, 'bife_temperado', 'comum', 10, SIMULATION.inventory).inventory;
    s.menu = [{ recipeId: 'bife_temperado', prices: { comum: 3 } }, null];
    const noHeroes = { ...SIMULATION, heroes: { ...SIMULATION.heroes, arrivalChance: 0 } };
    s = step(s, 59, noHeroes);
    expect(s.stats.customersServed).toBeGreaterThan(0);
    expect(s.reputation.sales).toBe(s.stats.customersServed);
  });

  it('Caçador + Coletor: a 1ª entrega é Carne Comum + Ervas', () => {
    const s = step(running(1, 1), 8, SIMULATION);
    expect(countItem(s.inventory, 'carne', 'comum')).toBeGreaterThanOrEqual(1);
    expect(countItem(s.inventory, 'ervas', 'comum')).toBeGreaterThanOrEqual(1);
    expect(s.stats.itemsCollected).toBe(2);
  });

  it('um Caçador entrega entre 8 e 12 itens num Dia de 60s (ações de 5–7s)', () => {
    const s = step(running(1), 60, SIMULATION);
    expect(s.stats.itemsCollected).toBeGreaterThanOrEqual(8);
    expect(s.stats.itemsCollected).toBeLessThanOrEqual(12);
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

  it('prato pronto sem espaço espera na cozinha e entra quando abre espaço', () => {
    let s = createInitialState(2);
    s.isPaused = false;
    s.inventory = addItem(s.inventory, 'carne', 'comum', 1, SIMULATION.inventory).inventory;
    s.inventory = addItem(s.inventory, 'ervas', 'comum', 1, SIMULATION.inventory).inventory;
    s = act(s, { type: 'cook', recipeId: 'bife_temperado', rarity: 'comum' });
    for (let i = 0; i < 20; i++)
      s.inventory = addItem(s.inventory, 'frutas', 'incomum', 10, SIMULATION.inventory).inventory;
    s = step(s, 10, SIMULATION);
    expect(s.kitchen.queue[0]?.remaining).toBe(0);
    expect(countItem(s.inventory, 'bife_temperado')).toBe(0);
    s = act(s, { type: 'discardSlot', slotIndex: 0 });
    s = step(s, 0.1, SIMULATION);
    expect(s.kitchen.queue).toEqual([]);
    expect(countItem(s.inventory, 'bife_temperado')).toBe(1);
  });

  it('a cozinha trabalha também à noite', () => {
    let s = createInitialState(2);
    s.isPaused = false;
    s = act(s, { type: 'skipToNight' });
    s.inventory = addItem(s.inventory, 'carne', 'comum', 1, SIMULATION.inventory).inventory;
    s.inventory = addItem(s.inventory, 'ervas', 'comum', 1, SIMULATION.inventory).inventory;
    s = act(s, { type: 'cook', recipeId: 'bife_temperado', rarity: 'comum' });
    s = step(s, 5, SIMULATION);
    expect(countItem(s.inventory, 'bife_temperado')).toBe(1);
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

  it('velocidade do debug multiplica o tempo de jogo, sem perder tempo no teto de dt', () => {
    vi.useFakeTimers();
    let t = 0;
    const engine = make(createMemoryStorage(), { now: () => t });
    engine.dispatch({ type: 'setPaused', paused: false });
    engine.setSpeed(10);
    engine.start();
    for (let i = 0; i < 20; i++) {
      t += 100;
      vi.advanceTimersByTime(100);
    }
    expect(engine.getSnapshot().elapsedSeconds).toBeCloseTo(20);
    engine.setSpeed(0); // valor inválido volta ao normal
    for (let i = 0; i < 10; i++) {
      t += 100;
      vi.advanceTimersByTime(100);
    }
    expect(engine.getSnapshot().elapsedSeconds).toBeCloseTo(21);
    engine.stop();
    vi.useRealTimers();
  });

  it('carrega o save existente ao criar', () => {
    const storage = createMemoryStorage();
    const first = make(storage);
    first.dispatch({ type: 'buyGenerator', generatorId: 'hunter' });
    first.command({ type: 'saveNow' });
    expect(make(storage).getSnapshot().generators.hunter.owned).toBe(1);
  });

  it('save da Fase 1 (schema 1) não abre: partida nova', () => {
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

  it('save que não abre fica guardado e volta quando a versão certa do jogo o abre', () => {
    const oldStorage = createMemoryStorage();
    const old = make(oldStorage);
    old.dispatch({ type: 'buyGenerator', generatorId: 'hunter' });
    old.command({ type: 'saveNow' });
    const good = oldStorage.read(SAVE_STORAGE_KEY)!;
    const newer = good.replaceAll(`"schemaVersion":${SCHEMA_VERSION}`, `"schemaVersion":${SCHEMA_VERSION + 1}`);
    const storage = createMemoryStorage({ [SAVE_STORAGE_KEY]: newer });

    const engine = make(storage);
    engine.command({ type: 'saveNow' }); // autosave da partida nova
    expect(storage.read(SAVE_BACKUP_KEY)).toBe(newer);
    expect(engine.hasBackup()).toBe(true);
    expect(engine.command({ type: 'restoreBackup' })).toEqual({
      type: 'imported',
      result: { ok: false, error: 'unsupported-version' },
    });

    storage.write(SAVE_BACKUP_KEY, good); // como se o jogo tivesse voltado à versão que lê o save
    const reloaded = make(storage);
    expect(reloaded.hasBackup()).toBe(true); // continua guardado depois de recarregar
    reloaded.command({ type: 'restoreBackup' });
    expect(reloaded.getSnapshot().generators.hunter.owned).toBe(1);
    expect(make(storage).getSnapshot().generators.hunter.owned).toBe(1);
    expect(reloaded.hasBackup()).toBe(false);
  });

  it('falha ao gravar não para o jogo: avisa e volta ao normal quando grava', () => {
    vi.useFakeTimers();
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let t = 0;
    let full = true;
    const memory = createMemoryStorage();
    const storage = {
      ...memory,
      write: (key: string, value: string) => {
        if (full) throw new Error('QuotaExceededError');
        memory.write(key, value);
      },
    };
    const engine = make(storage, { now: () => t });
    const wait = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) {
        t += 100;
        vi.advanceTimersByTime(100);
      }
    };
    engine.dispatch({ type: 'setPaused', paused: false });
    engine.start();
    wait(15);
    expect(engine.getSnapshot().elapsedSeconds).toBeCloseTo(15);
    expect(engine.getSaveStatus()).toBe('failed');
    full = false;
    wait(10);
    expect(engine.getSaveStatus()).toBe('ok');
    expect(memory.read(SAVE_STORAGE_KEY)).not.toBeNull();
    engine.stop();
    error.mockRestore();
  });

  it('save guardado não é apagado se a gravação dele falhar', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const source = createMemoryStorage();
    make(source).command({ type: 'saveNow' });
    const memory = createMemoryStorage({ [SAVE_BACKUP_KEY]: source.read(SAVE_STORAGE_KEY)! });
    const engine = make({
      ...memory,
      write: () => {
        throw new Error('QuotaExceededError');
      },
    });
    engine.command({ type: 'restoreBackup' });
    expect(engine.hasBackup()).toBe(true);
    error.mockRestore();
  });

  it('duas abas: a mais antiga para e não grava por cima da nova', () => {
    const storage = createMemoryStorage();
    const older = make(storage);
    const newer = make(storage);
    newer.dispatch({ type: 'buyGenerator', generatorId: 'hunter' });
    newer.command({ type: 'saveNow' });
    const saved = storage.read(SAVE_STORAGE_KEY);

    expect(older.command({ type: 'saveNow' })).toEqual({ type: 'saved', savedAt: null });
    older.dispatch({ type: 'hardReset' });
    expect(storage.read(SAVE_STORAGE_KEY)).toBe(saved);
    expect(older.getSaveStatus()).toBe('other-tab');
    expect(newer.getSaveStatus()).toBe('ok');
  });

  it('hard reset apaga também o save guardado; nova partida não', () => {
    const storage = createMemoryStorage({ [SAVE_STORAGE_KEY]: '{quebrado' });
    const engine = make(storage);
    engine.dispatch({ type: 'newRun' });
    expect(engine.hasBackup()).toBe(true);
    engine.dispatch({ type: 'hardReset' });
    expect(engine.hasBackup()).toBe(false);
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

describe('clientes', () => {
  it('critério de aceite: Dia 1 coleta, cozinha o Bife, põe no cardápio e recruta o herói garantido', () => {
    let s = createInitialState(3);
    s = act(s, { type: 'buyGenerator', generatorId: 'hunter' });
    s = act(s, { type: 'buyGenerator', generatorId: 'gatherer' });
    expect(s.resources.gold).toBe(0);
    s = act(s, { type: 'setPaused', paused: false });
    s = step(s, 8, SIMULATION); // 1ª ação de cada um termina em até 8s
    s = act(s, { type: 'cook', recipeId: 'bife_temperado', rarity: 'comum' });
    expect(countItem(s.inventory, 'bife_temperado')).toBe(0);
    s = step(s, 5, SIMULATION); // prato comum fica pronto em 3–5s
    expect(countItem(s.inventory, 'bife_temperado')).toBe(1);
    expect(s.stats.dishesCooked).toBe(1);
    s = act(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado' });
    s = act(s, { type: 'setMenuPrice', slotIndex: 0, rarity: 'comum', price: 3 }); // 95% de chance
    // O 1º cliente também chega aos 15s e levaria o único Bife: aqui ele atrasa.
    s.tavern = { ...s.tavern, nextCustomerIn: 1000 };
    // O herói garantido (Druída, gosta de terroso) chega aos 15s e come o Bife.
    let guard = 0;
    while (!s.heroes.visitors.some((v) => v.status === 'ready') && guard++ < 60) s = step(s, 1, SIMULATION);
    const ready = s.heroes.visitors.find((v) => v.status === 'ready')!;
    expect(ready.hero).toMatchObject({ classId: 'druida', rarity: 'comum' });
    expect(s.resources.gold).toBe(3); // pagou o Bife a 50% do preço
    s = act(s, { type: 'recruitHero', heroId: ready.hero.id });
    expect(s.heroes.team).toHaveLength(1);
    expect(s.heroes.visitors).toHaveLength(0);
  });

  it('cliente passa a cada 15s de Dia, é atendido em 3s e come por 5s antes de pagar', () => {
    let s = createInitialState(1);
    s.isPaused = false;
    s.inventory = addItem(s.inventory, 'bife_temperado', 'comum', 5, SIMULATION.inventory).inventory;
    s = act(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado' });
    s = act(s, { type: 'setMenuPrice', slotIndex: 0, rarity: 'comum', price: 3 });
    s.heroes.nextHeroIn = 1000; // sem herói ocupando o taverneiro
    s = step(s, 14.9, SIMULATION);
    expect(s.stats.customersPassed).toBe(0);
    s = step(s, 0.2, SIMULATION);
    expect(s.stats.customersPassed).toBe(1);
    expect(s.tavern.diners).toHaveLength(1); // com 95% de chance, esta semente entra
    expect(s.tavern.diners[0]!.status).toBe('ordered');
    expect(countItem(s.inventory, 'bife_temperado')).toBe(4);
    s = step(s, 3, SIMULATION); // atendimento
    expect(s.tavern.diners[0]!.status).toBe('eating');
    s = step(s, 4.8, SIMULATION);
    expect(s.resources.gold).toBe(20);
    s = step(s, 0.2, SIMULATION);
    expect(s.resources.gold).toBe(23);
    expect(s.tavern.diners).toEqual([]);
    expect(s.reputation.sales).toBe(1);
  });

  it('à noite nenhum cliente passa, mas quem está comendo termina e paga', () => {
    let s = createInitialState(1);
    s.isPaused = false;
    s.clock = { phase: 'day', phaseRemaining: 1, dayNumber: 1 };
    s.tavern = {
      nextCustomerIn: 50,
      nextTicket: 2,
      diners: [
        {
          items: [{ itemId: 'bife_temperado', rarity: 'comum', price: 6 }],
          price: 6,
          status: 'eating',
          ticket: 1,
          remaining: 3,
        },
      ],
    };
    s = step(s, 25, SIMULATION);
    expect(s.clock.phase).toBe('night');
    expect(s.resources.gold).toBe(26);
    expect(s.stats.customersPassed).toBe(0);
    expect(s.tavern.nextCustomerIn).toBeCloseTo(49);
  });

  it('com cardápio e clientes, passo grande e passos pequenos dão o mesmo resultado', () => {
    let start = running(2, 2, 11);
    start.inventory = addItem(start.inventory, 'bife_temperado', 'comum', 10, SIMULATION.inventory).inventory;
    start.inventory = addItem(start.inventory, 'carne', 'comum', 3, SIMULATION.inventory).inventory;
    start.inventory = addItem(start.inventory, 'ervas', 'comum', 3, SIMULATION.inventory).inventory;
    start = act(start, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado' });
    start = act(start, { type: 'cook', recipeId: 'bife_temperado', rarity: 'comum', times: 3 });
    const big = step(start, 50, SIMULATION);
    let small = start;
    for (let i = 0; i < 100; i++) small = step(small, 0.5, SIMULATION);
    expect(small.stats).toEqual(big.stats);
    expect(small.resources).toEqual(big.resources);
    expect(small.inventory).toEqual(big.inventory);
    expect(big.stats.dishesCooked).toBe(3);
  });
});

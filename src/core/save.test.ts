import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/balance';
import { applyAction } from './actions';
import { step } from './loop';
import {
  createSaveFile,
  decodeExport,
  deserialize,
  encodeExport,
  migrate,
  serialize,
} from './save';
import { createInitialState, type GameState } from './state';

const played = (): GameState => {
  let s: GameState = { ...createInitialState(5), isPaused: false };
  s = applyAction(s, { type: 'buyGenerator', generatorId: 'hunter' }, SIMULATION).state;
  s = applyAction(s, { type: 'buyGenerator', generatorId: 'gatherer' }, SIMULATION).state;
  return step(s, 37.5, SIMULATION);
};

describe('save', () => {
  it('serialize → deserialize preserva o estado (estoque, temporizadores, RNG)', () => {
    const state = played();
    expect(state.stats.itemsCollected).toBeGreaterThan(0);
    const r = deserialize(serialize(state, 42));
    expect(r).toEqual({ ok: true, save: createSaveFile(state, 42) });
  });

  it('após carregar, a simulação continua igual (RNG retomado)', () => {
    const state = played();
    const r = deserialize(serialize(state, 1));
    if (!r.ok) throw new Error('esperava ok');
    expect(step(r.save.state, 20, SIMULATION)).toEqual(step(state, 20, SIMULATION));
  });

  it('export Base64 → import preserva o estado', () => {
    const save = createSaveFile(played(), 42);
    const payload = encodeExport(save);
    expect(payload).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(decodeExport(payload)).toEqual({ ok: true, save });
  });

  it('aceita export com espaços e quebras de linha', () => {
    const save = createSaveFile(played(), 1);
    const payload = encodeExport(save);
    const wrapped = ` ${payload.slice(0, 10)}\n${payload.slice(10)} `;
    expect(decodeExport(wrapped)).toEqual({ ok: true, save });
  });

  it('descarta campos desconhecidos', () => {
    const save = createSaveFile(createInitialState(), 1);
    const r = migrate({ ...save, extra: true, state: { ...save.state, hack: 1 } });
    expect(r).toEqual({ ok: true, save });
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['%%%', 'invalid-base64'],
    [btoa('{nope'), 'invalid-json'],
    [btoa('{"schemaVersion":3}'), 'invalid-shape'],
    [btoa('[]'), 'invalid-shape'],
    [btoa('{"schemaVersion":1,"savedAt":0,"state":{}}'), 'unsupported-version'],
    [btoa('{"schemaVersion":99,"savedAt":0,"state":{}}'), 'unsupported-version'],
  ])('rejeita import inválido %j → %s', (payload, error) => {
    expect(decodeExport(payload)).toEqual({ ok: false, error });
  });

  it('salva e carrega heróis com modificadores', () => {
    const state = createInitialState();
    state.heroes.team = [
      { id: 7, classId: 'paladino', gender: 'f', name: 'Hilda', rarity: 'raro', modifiers: [{ source: 'raridade', stat: 'hp', percent: 0.3 }], hungry: true },
    ];
    const r = deserialize(serialize(state, 1));
    expect(r.ok && r.save.state.heroes.team).toEqual(state.heroes.team);
  });

  it('migra save da v0.2.0 (schema 2) mantendo o progresso', () => {
    const current = played();
    const v2 = {
      schemaVersion: 2,
      savedAt: 7,
      state: {
        schemaVersion: 2,
        resources: current.resources,
        generators: current.generators,
        inventory: current.inventory,
        clock: current.clock,
        isPaused: current.isPaused,
        rngSeed: current.rngSeed,
        stats: { itemsCollected: current.stats.itemsCollected, itemsLost: current.stats.itemsLost },
        elapsedSeconds: current.elapsedSeconds,
      },
    };
    const r = migrate(v2);
    if (!r.ok) throw new Error(r.error);
    expect(r.save.schemaVersion).toBe(5);
    expect(r.save.state.heroes).toMatchObject({ team: [], visitors: [], guaranteedDone: false });
    expect(r.save.state.kitchen).toEqual({ queue: [], timeMultiplier: 1 });
    expect(r.save.state.inventory).toEqual(current.inventory);
    expect(r.save.state.generators).toEqual(current.generators);
    expect(r.save.state.menu).toEqual([null, null]);
    expect(r.save.state.knownRecipes).toHaveLength(4);
    expect(r.save.state.tavern).toEqual({ nextCustomerIn: 8, diners: [] });
    expect(r.save.state.stats).toEqual({ ...current.stats, customersPassed: 0, customersServed: 0, goldEarned: 0, dishesCooked: 0 });
  });

  it('rejeita formas inválidas', () => {
    const base = createSaveFile(createInitialState(), 1);
    const st = base.state;
    const slot = (s: unknown) => [s, ...st.inventory.slice(1)];
    const bad = [
      { ...st, resources: { gold: -1 } },
      { ...st, generators: { ...st.generators, hunter: { owned: 1, timers: [], firstActionDone: false } } },
      { ...st, generators: { ...st.generators, hunter: { owned: 1.5, timers: [1], firstActionDone: false } } },
      { ...st, clock: { ...st.clock, phase: 'dusk' } },
      { ...st, isPaused: 'sim' },
      { ...st, rngSeed: -3 },
      { ...st, inventory: st.inventory.slice(1) },
      { ...st, inventory: slot({ itemId: 'carne', rarity: 'comum', quantity: 11 }) },
      { ...st, inventory: slot({ itemId: 'ervas', rarity: 'epico', quantity: 1 }) },
      { ...st, inventory: slot({ itemId: 'pao', rarity: 'comum', quantity: 1 }) },
      { ...st, stats: { itemsCollected: 0 } },
      { ...st, knownRecipes: ['pudim'] },
      { ...st, menu: [null] },
      { ...st, menu: [{ recipeId: 'bife_temperado', priceFactor: 3 }, null] },
      { ...st, menu: [{ recipeId: 'bife_temperado', priceFactor: 1 }, { recipeId: 'bife_temperado', priceFactor: 1 }] },
      { ...st, knownRecipes: [], menu: [{ recipeId: 'bife_temperado', priceFactor: 1 }, null] },
      { ...st, tavern: { nextCustomerIn: -1, diners: [] } },
      { ...st, kitchen: { queue: [], timeMultiplier: 0 } },
      { ...st, heroes: { ...st.heroes, team: [{ id: 1, classId: 'mago', gender: 'm', name: 'X', rarity: 'comum', modifiers: [], hungry: false }] } },
      { ...st, heroes: { ...st.heroes, visitors: [{ hero: { id: 1, classId: 'druida', gender: 'm', name: 'X', rarity: 'comum', modifiers: [], hungry: false }, status: 'dançando', timeLeft: 1, price: 0, dishId: null }] } },
      { ...st, heroes: { ...st.heroes, guaranteedDone: 'sim' } },
      { ...st, kitchen: { queue: [{ recipeId: 'pudim', rarity: 'comum', ingredients: [], remaining: 1 }], timeMultiplier: 1 } },
      { ...st, tavern: { nextCustomerIn: 1, diners: [{ dishId: 'x', rarity: 'comum', price: 1, remaining: 1 }] } },
    ];
    for (const state of bad) expect(migrate({ ...base, state })).toEqual({ ok: false, error: 'invalid-shape' });
  });
});

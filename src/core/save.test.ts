import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import { applyAction } from './actions';
import { step } from './loop';
import { createSaveFile, decodeExport, deserialize, encodeExport, migrate, serialize } from './save';
import { createInitialState, SCHEMA_VERSION, type GameState } from './state';
import { heroStats, makeHero } from './heroes';
import { fixedRng } from './test-utils';
import SAVE_V0_3_14 from './fixtures/save-v0.3.14.txt?raw';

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

  it('migra save v8: herói da equipe sem crédito de refeição', () => {
    const state = createInitialState();
    state.heroes.team = [
      {
        id: 7,
        classId: 'barbaro',
        gender: 'f',
        name: 'Gaia',
        rarity: 'comum',
        potential: {},
        level: 1,
        xp: 0,
        talents: [],
        equipment: { arma: null, armadura: null, acessorio: null },
        hungry: false,
        dead: false,
        mealCredit: true,
      },
    ];
    const v8 = JSON.parse(JSON.stringify(createSaveFile(state, 1)));
    v8.schemaVersion = 8;
    v8.state.schemaVersion = 8;
    delete v8.state.heroes.team[0].mealCredit;
    const r = migrate(v8);
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.heroes.team[0]).toMatchObject({ name: 'Gaia', mealCredit: false });
  });

  it('migra save v9: unidades de coleta vão para a Floresta', () => {
    const state = createInitialState();
    state.generators.hunter = { owned: 2, timers: [1, 2], firstActionDone: true, areas: ['floresta', 'floresta'] };
    const v9 = JSON.parse(JSON.stringify(createSaveFile(state, 1)));
    v9.schemaVersion = 9;
    v9.state.schemaVersion = 9;
    delete v9.state.collectionArea;
    for (const g of Object.values(v9.state.generators) as Record<string, unknown>[]) delete g.areas;
    const r = migrate(v9);
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.collectionArea).toBe('floresta');
    expect(r.save.state.generators.hunter.areas).toEqual(['floresta', 'floresta']);
    expect(r.save.state.generators.gatherer.areas).toEqual([]);
  });

  it('migra save da v0.2.8 (schema 10): reputação começa nas vendas já feitas', () => {
    const state = createInitialState();
    state.stats.customersServed = 12;
    const v10 = JSON.parse(JSON.stringify(createSaveFile(state, 1)));
    v10.schemaVersion = 10;
    v10.state.schemaVersion = 10;
    delete v10.state.reputation;
    const r = migrate(v10);
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.reputation).toEqual({ sales: 12, points: 12, salesToday: {} });
  });

  it('salva e carrega heróis com modificadores', () => {
    const state = createInitialState();
    state.heroes.team = [
      {
        id: 7,
        classId: 'paladino',
        gender: 'f',
        name: 'Hilda',
        rarity: 'raro',
        potential: {},
        level: 1,
        xp: 0,
        talents: [],
        equipment: { arma: null, armadura: null, acessorio: null },
        hungry: true,
        dead: false,
        mealCredit: true,
      },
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
    expect(r.save.schemaVersion).toBe(SCHEMA_VERSION);
    expect(r.save.state.heroes.team.every((h) => h.mealCredit === false)).toBe(true);
    expect(r.save.state.heroes).toMatchObject({ team: [], visitors: [], guaranteedDone: false });
    expect(r.save.state.kitchen).toEqual({ queue: [], drinks: [], timeMultiplier: 1 });
    expect(r.save.state.inventory).toEqual(current.inventory);
    expect(r.save.state.generators).toEqual(current.generators);
    expect(r.save.state.menu).toEqual([null, null]);
    expect(r.save.state.knownRecipes).toEqual(['bife_temperado']);
    expect(r.save.state.tavern).toEqual({ nextCustomerIn: 15, diners: [], nextTicket: 1 });
    expect(r.save.state.stats).toEqual({
      ...current.stats,
      customersPassed: 0,
      customersServed: 0,
      goldEarned: 0,
      dishesCooked: 0,
    });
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
      { ...st, inventory: slot({ itemId: 'carne', rarity: 'comum', quantity: 0 }) },
      { ...st, inventory: slot({ itemId: 'ervas', rarity: 'epico', quantity: 1 }) },
      { ...st, inventory: slot({ itemId: 'pao', rarity: 'comum', quantity: 1 }) },
      { ...st, stats: { itemsCollected: 0 } },
      { ...st, knownRecipes: ['pudim'] },
      { ...st, menu: [{ recipeId: 'bife_temperado', prices: { comum: -3 } }, null] },
      {
        ...st,
        menu: [
          { recipeId: 'bife_temperado', prices: {} },
          { recipeId: 'bife_temperado', prices: {} },
        ],
      },
      { ...st, knownRecipes: [], menu: [{ recipeId: 'bife_temperado', prices: {} }, null] },
      { ...st, tavern: { nextCustomerIn: -1, diners: [] } },
      { ...st, kitchen: { queue: [], timeMultiplier: 0 } },
      {
        ...st,
        heroes: {
          ...st.heroes,
          team: [
            {
              id: 1,
              classId: 'mago',
              gender: 'm',
              name: 'X',
              rarity: 'comum',
              potential: {},
              level: 1,
              xp: 0,
              talents: [],
              equipment: { arma: null, armadura: null, acessorio: null },
              hungry: false,
            },
          ],
        },
      },
      {
        ...st,
        heroes: {
          ...st.heroes,
          visitors: [
            {
              hero: {
                id: 1,
                classId: 'druida',
                gender: 'm',
                name: 'X',
                rarity: 'comum',
                potential: {},
                level: 1,
                xp: 0,
                talents: [],
                equipment: { arma: null, armadura: null, acessorio: null },
                hungry: false,
              },
              status: 'dançando',
              timeLeft: 1,
              price: 0,
              dishId: null,
            },
          ],
        },
      },
      { ...st, heroes: { ...st.heroes, guaranteedDone: 'sim' } },
      {
        ...st,
        kitchen: { queue: [{ recipeId: 'pudim', rarity: 'comum', ingredients: [], remaining: 1 }], timeMultiplier: 1 },
      },
      { ...st, tavern: { nextCustomerIn: 1, diners: [{ dishId: 'x', rarity: 'comum', price: 1, remaining: 1 }] } },
      { ...st, upgrades: { ...st.upgrades, muralhas: -1 } },
      { ...st, defense: { ...st.defense, tavernHp: st.defense.tavernMaxHp + 1 } },
    ];
    for (const state of bad) expect(migrate({ ...base, state })).toEqual({ ok: false, error: 'invalid-shape' });
  });

  it('migra save da v0.2.3 (schema 5): taverna cheia, heróis de pé, onda da noite atual', () => {
    const st = createInitialState();
    st.knownRecipes = ['bife_temperado', 'salada_frutas', 'carne_cozida_fina', 'file_especiarias'];
    st.clock = { phase: 'day', phaseRemaining: 20, dayNumber: 3 };
    st.heroes.team = [
      {
        id: 1,
        classId: 'druida',
        gender: 'f',
        name: 'Hilda',
        rarity: 'comum',
        potential: {},
        level: 1,
        xp: 0,
        talents: [],
        equipment: { arma: null, armadura: null, acessorio: null },
        hungry: false,
        dead: false,
        mealCredit: false,
      },
    ];
    const old = JSON.parse(serialize(st, 1));
    old.schemaVersion = 5;
    old.state.schemaVersion = 5;
    delete old.state.defense;
    delete old.state.heroes.team[0].dead;
    const r = migrate(old);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.save.state.heroes.team[0]!.dead).toBe(false);
    expect(r.save.state.knownRecipes).toHaveLength(4);
    expect(r.save.state.defense).toMatchObject({ tavernHp: 400, nightsSurvived: 0, combat: null, defeated: false });
    // Onda da noite 3: orçamento 1 + 3.
    const cost = r.save.state.defense.nextWave.reduce((n, w) => n + SIMULATION.enemies[w.enemyId].cost, 0);
    expect(cost).toBe(4);
  });

  it('rejeita defesa inválida', () => {
    const st = createInitialState();
    const base = JSON.parse(serialize(st, 1));
    for (const defense of [
      { ...st.defense, tavernHp: 999 },
      { ...st.defense, nextWave: [{ enemyId: 'dragao', rarity: 'comum' }] },
      { ...st.defense, combat: { night: 1 } },
      { ...st.defense, defeated: 'sim' },
    ]) {
      expect(migrate({ ...base, state: { ...base.state, defense } })).toEqual({ ok: false, error: 'invalid-shape' });
    }
  });

  it('migra save da v0.2.10 (schema 11) no meio da noite: combatentes ganham taunt null', () => {
    let s: GameState = { ...createInitialState(3), isPaused: false };
    s = applyAction(s, { type: 'skipToNight' }, SIMULATION).state;
    s = step(s, 4, SIMULATION);
    const c = s.defense.combat!;
    expect(c.enemies.length).toBeGreaterThan(0);
    const strip = (list: typeof c.enemies) => list.map(({ taunt: _taunt, ...rest }) => rest);
    const old = JSON.parse(serialize(s, 1));
    old.schemaVersion = 11;
    old.state.schemaVersion = 11;
    old.state.defense.combat = { ...old.state.defense.combat, heroes: strip(c.heroes), enemies: strip(c.enemies) };
    const r = migrate(old);
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.defense.combat!.enemies.every((e) => e.taunt === null)).toBe(true);
  });

  it('migra do schema 13: herói perde os modificadores gravados e ganha Potencial neutro, nível 1 e XP 0', () => {
    const state = createInitialState();
    state.heroes.team = [makeHero(1, 'paladino', 'raro', fixedRng(0), SIMULATION)];
    const { potential: _p, level: _l, xp: _x, ...oldHero } = state.heroes.team[0]!;
    const old = {
      schemaVersion: 13,
      savedAt: 1,
      state: {
        ...state,
        schemaVersion: 13,
        heroes: {
          ...state.heroes,
          team: [{ ...oldHero, modifiers: [{ source: 'raridade', stat: 'hp', percent: 0.3 }] }],
        },
      },
    };
    const r = migrate(old);
    if (!r.ok) throw new Error(r.error);
    const hero = r.save.state.heroes.team[0]!;
    expect(hero).not.toHaveProperty('modifiers');
    expect(hero).toMatchObject({ potential: { strength: 0, constitution: 0 }, level: 1, xp: 0 });
    // Raridade +30% vinda dos dados (desde a v0.3.26, nos atributos).
    expect(heroStats(hero, SIMULATION)).toMatchObject({ hp: 169, attack: 10, strength: 78, constitution: 130 });
  });

  it('migra do schema 29: Potencial de ATQ vira Força; o de HP e DEF, Constituição (média)', () => {
    const st = createInitialState(5);
    const old = { hp: 0.3, attack: -0.2, defense: 0.1, speed: 0.05, agility: 0.4 };
    const h = { ...makeHero(1, 'paladino', 'comum', fixedRng(0), SIMULATION), potential: old };
    st.heroes.team = [h];
    st.heroes.visitors = [
      { hero: { ...h, id: 2 }, status: 'waiting', timeLeft: 5, price: 0, dishId: null, ticket: 0, overnight: false },
    ];
    const r = migrate({ schemaVersion: 29, savedAt: 1, state: { ...st, schemaVersion: 29 } });
    if (!r.ok) throw new Error(r.error);
    const expected = { strength: -0.2, constitution: expect.closeTo(0.2), speed: 0.05, agility: 0.4 };
    expect(r.save.state.heroes.team[0]!.potential).toEqual(expected);
    expect(r.save.state.heroes.visitors[0]!.hero.potential).toEqual(expected);
  });

  it('migra do schema 30: pontos de reputação a partir das vendas (até o teto) e demanda cheia', () => {
    const st = createInitialState(5);
    const old = (sales: number) => ({
      schemaVersion: 30,
      savedAt: 1,
      state: { ...st, schemaVersion: 30, reputation: { sales } },
    });
    const r = migrate(old(40));
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.reputation).toEqual({ sales: 40, points: 40, salesToday: {} });
    const big = migrate(old(900));
    expect(big.ok && big.save.state.reputation.points).toBe(275);
  });

  it('migra do schema 14: meta vazio (prestígio 0, sem relíquias, recordes zerados)', () => {
    const { meta: _meta, ...state } = createInitialState();
    const r = migrate({ schemaVersion: 14, savedAt: 1, state: { ...state, schemaVersion: 14 } });
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.meta).toEqual({
      prestigePoints: 0,
      relics: {},
      records: { runs: 0, bestScore: 0, bestNights: 0 },
    });
  });

  it('migra do schema 18: a semente da run vira a semente atual do RNG', () => {
    const { runSeed: _runSeed, ...state } = createInitialState(5);
    const r = migrate({ schemaVersion: 18, savedAt: 1, state: { ...state, schemaVersion: 18 } });
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.runSeed).toBe(state.rngSeed);
    expect(r.save.state.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('migra do schema 22: chefes derrotados começam em 0', () => {
    const st = createInitialState(5);
    const { bossesDefeated: _b, ...stats } = st.stats;
    const r = migrate({ schemaVersion: 22, savedAt: 1, state: { ...st, stats, schemaVersion: 22 } });
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.stats.bossesDefeated).toBe(0);
    expect(r.save.state.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('migra do schema 23: relatório da noite ganha sobreviventes do amanhecer em 0', () => {
    const st = createInitialState(5);
    const lastReport = {
      night: 2,
      won: true,
      kills: 3,
      gold: 9,
      xp: 30,
      levelUps: [],
      drops: 0,
      tavernDamage: 4,
      fallen: [],
      unlocked: [],
    };
    const state = { ...st, schemaVersion: 23, defense: { ...st.defense, lastReport } };
    const r = migrate({ schemaVersion: 23, savedAt: 1, state });
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.defense.lastReport).toMatchObject({ dawnSurvivors: 0, dawnDamage: 0, tavernDamage: 4 });
    expect(r.save.state.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('o meta sobrevive a salvar e carregar', () => {
    const state = createInitialState();
    state.meta = {
      prestigePoints: 5,
      relics: { tomo_veterano: 1 },
      records: { runs: 2, bestScore: 300, bestNights: 3 },
    };
    const r = deserialize(serialize(state, 1));
    expect(r.ok && r.save.state.meta).toEqual(state.meta);
  });

  it('rejeita relíquia desconhecida; aceita o estoque maior do Baú sem Fundo', () => {
    const bad = createInitialState();
    bad.meta = { ...bad.meta, relics: { nao_existe: 1 } };
    expect(deserialize(serialize(bad, 1)).ok).toBe(false);
    const bau = createInitialState(1, { ...createInitialState().meta, relics: { bau_sem_fundo: 2 } });
    expect(bau.inventory).toHaveLength(28);
    expect(deserialize(serialize(bau, 1)).ok).toBe(true);
  });
});

describe('save antigo depois de um rebalanceamento', () => {
  const load = (state: GameState) => {
    const r = deserialize(serialize(state, 1));
    if (!r.ok) throw new Error(r.error);
    return r.save.state;
  };

  /** Export feito pelo código da v0.3.14: Noite em combate, equipe com talentos e itens, relíquias e upgrades. */
  it('um save da v0.3.14 continua abrindo, sem perder nada', () => {
    const old = JSON.parse(atob(SAVE_V0_3_14.trim())) as { state: GameState };
    const r = decodeExport(SAVE_V0_3_14);
    if (!r.ok) throw new Error(`${r.error}: falta uma migração ou um ajuste em fitToBalance`);
    const { state } = r.save;
    expect(state.meta).toEqual(old.state.meta);
    expect(state.resources).toEqual(old.state.resources);
    expect(state.heroes.team.map((h) => h.level)).toEqual(old.state.heroes.team.map((h) => h.level));
    expect(state.inventory.filter(Boolean)).toEqual(old.state.inventory.filter(Boolean));
    expect(() => step(state, 60, SIMULATION)).not.toThrow();
  });

  it('estoque: ganha os slots que faltam; se diminuiu, só saem slots vazios', () => {
    const s = createInitialState();
    const carne = { itemId: 'carne', rarity: 'comum', quantity: 3 } as const;
    expect(load({ ...s, inventory: [null, carne] }).inventory).toEqual([null, carne, ...Array(18).fill(null)]);
    expect(load({ ...s, inventory: [...Array(23).fill(null), carne] }).inventory).toEqual([
      ...Array(19).fill(null),
      carne,
    ]);
    // Mais itens do que slots: nenhum item se perde.
    expect(load({ ...s, inventory: Array.from({ length: 22 }, () => carne) }).inventory).toHaveLength(22);
    // Pilha maior que o limite atual também fica.
    expect(load({ ...s, inventory: [{ ...carne, quantity: 50 }] }).inventory[0]!.quantity).toBe(50);
  });

  it('cardápio, preço, upgrades e relíquias ficam dentro dos limites atuais', () => {
    const s = createInitialState();
    const entry = { recipeId: 'bife_temperado', prices: { comum: 99 } } as const;
    const loaded = load({
      ...s,
      menu: [null, null, entry],
      drinkMenu: [],
      upgrades: { ...s.upgrades, muralhas: 99 },
      meta: { ...s.meta, relics: { tomo_veterano: 99 } },
    });
    expect(loaded.menu).toEqual([null, { ...entry, prices: { comum: 12 } }]);
    expect(loaded.drinkMenu).toEqual(s.drinkMenu);
    expect(loaded.upgrades.muralhas).toBe(SIMULATION.upgrades.muralhas.maxLevel);
    expect(loaded.meta.relics).toEqual({ tomo_veterano: SIMULATION.relics.tomo_veterano.maxLevel });
  });
});

describe('save v28', () => {
  it('preço em % do cardápio vira o preço em ouro que já era cobrado', () => {
    const s = createInitialState();
    const old = {
      schemaVersion: 27,
      savedAt: 0,
      state: {
        ...s,
        schemaVersion: 27,
        knownRecipes: ['bife_temperado', 'file_especiarias', 'cerveja'],
        menu: [
          { recipeId: 'bife_temperado', priceFactor: 1 },
          { recipeId: 'file_especiarias', priceFactor: 0.5 },
        ],
        drinkMenu: [{ recipeId: 'cerveja', priceFactor: 0.9 }],
      },
    };
    const r = migrate(old);
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.menu).toEqual([
      { recipeId: 'bife_temperado', prices: {} },
      { recipeId: 'file_especiarias', prices: { raro: 13, epico: 20 } },
    ]);
    expect(r.save.state.drinkMenu).toEqual([{ recipeId: 'cerveja', prices: {} }]); // 3,6g já era cobrado como 4g
  });
});

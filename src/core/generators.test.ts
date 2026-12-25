import { describe, expect, it } from 'vitest';
import { AREAS } from '../data/areas';
import { GENERATORS } from '../data/balance';
import { SIMULATION } from '../data/simulation';
import { RARITIES } from '../data/rarities';
import { addItem, countItem, createInventory } from './inventory';
import {
  getGeneratorCost,
  rollActionSeconds,
  knownRecipeDropFilter,
  rollDrop,
  rollRarity,
  completeCollection,
  type CollectionState,
} from './generators';
import { createSeededRng } from './rng';
import { fixedRng } from './test-utils';
import { applyAction } from './actions';
import { step } from './loop';
import { createInitialState, type GameState } from './state';

/** Todas as plantas numa lista só (como era a Floresta antes das Colinas): testa o sorteio em si. */
const ALL_PLANTS = ['ervas', 'ervas_finas', 'especiarias', 'frutas', 'cevada'] as const;

const act = (s: GameState, a: Parameters<typeof applyAction>[1]) => {
  const r = applyAction(s, a, SIMULATION);
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

const tables = SIMULATION;

const collection = (hunterTimers: number[], gathererTimers: number[] = []): CollectionState => ({
  generators: {
    hunter: {
      owned: hunterTimers.length,
      timers: hunterTimers,
      firstActionDone: false,
      areas: hunterTimers.map(() => 'floresta' as const),
    },
    gatherer: {
      owned: gathererTimers.length,
      timers: gathererTimers,
      firstActionDone: false,
      areas: gathererTimers.map(() => 'floresta' as const),
    },
  },
  inventory: createInventory(SIMULATION.inventory),
  itemsCollected: 0,
  itemsLost: 0,
});

/** Jogo em andamento, no Dia 1, com essas unidades de coleta. */
const playing = (c: CollectionState, seed = 1): GameState => ({
  ...createInitialState(seed),
  isPaused: false,
  generators: c.generators,
  inventory: c.inventory,
});

describe('custo dos geradores', () => {
  it('escala como base × 1.15^quantidade, arredondado para baixo', () => {
    expect(getGeneratorCost(GENERATORS.hunter, 0)).toBe(10);
    expect(getGeneratorCost(GENERATORS.hunter, 1)).toBe(11);
    expect(getGeneratorCost(GENERATORS.gatherer, 2)).toBe(13);
  });
});

describe('sorteios', () => {
  it('tempo de ação entre 6s e 8s', () => {
    expect(rollActionSeconds(fixedRng(0), GENERATORS.hunter)).toBe(6);
    expect(rollActionSeconds(fixedRng(0.999999), GENERATORS.hunter)).toBeCloseTo(8);
  });

  it('raridade segue 60/25/10/5', () => {
    expect(rollRarity(fixedRng(0.59), RARITIES)).toBe('comum');
    expect(rollRarity(fixedRng(0.6), RARITIES)).toBe('incomum');
    expect(rollRarity(fixedRng(0.84), RARITIES)).toBe('incomum');
    expect(rollRarity(fixedRng(0.85), RARITIES)).toBe('raro');
    expect(rollRarity(fixedRng(0.95), RARITIES)).toBe('epico');
  });

  it('distribuição aproximada em muitas rolagens', () => {
    const rng = createSeededRng(1);
    const counts = { comum: 0, incomum: 0, raro: 0, epico: 0 };
    const n = 20_000;
    for (let i = 0; i < n; i++) counts[rollRarity(rng.next, RARITIES)]++;
    expect(counts.comum / n).toBeCloseTo(0.6, 1);
    expect(counts.incomum / n).toBeCloseTo(0.25, 1);
    expect(counts.raro / n).toBeCloseTo(0.1, 1);
    expect(counts.epico / n).toBeCloseTo(0.05, 1);
  });

  it('Coletor respeita as raridades válidas de cada planta', () => {
    // raridade comum → Ervas, Frutas ou Cevada (pesos 1/3, 2/5 e 1/2 pela escassez)
    expect(rollDrop(fixedRng(0.1, 0), ALL_PLANTS, tables)).toEqual({
      itemId: 'ervas',
      rarity: 'comum',
    });
    expect(rollDrop(fixedRng(0.1, 0.5), ALL_PLANTS, tables)).toEqual({
      itemId: 'frutas',
      rarity: 'comum',
    });
    expect(rollDrop(fixedRng(0.1, 0.9), ALL_PLANTS, tables)).toEqual({
      itemId: 'cevada',
      rarity: 'comum',
    });
    // incomum → Ervas Finas ou Frutas
    expect(rollDrop(fixedRng(0.7, 0), ALL_PLANTS, tables)).toEqual({
      itemId: 'ervas_finas',
      rarity: 'incomum',
    });
    // raro/épico → só Especiarias
    expect(rollDrop(fixedRng(0.9, 0.5), ALL_PLANTS, tables)).toEqual({
      itemId: 'especiarias',
      rarity: 'raro',
    });
    expect(rollDrop(fixedRng(0.97, 0.5), ALL_PLANTS, tables)).toEqual({
      itemId: 'especiarias',
      rarity: 'epico',
    });
  });

  it('Caçador traz Carne em qualquer raridade', () => {
    expect(rollDrop(fixedRng(0.95, 0), AREAS.floresta.outputs.hunter, tables)).toEqual({
      itemId: 'carne',
      rarity: 'epico',
    });
  });

  it('sem item na raridade sorteada, usa a raridade válida mais próxima', () => {
    const onlyErvas = ['ervas'] as const;
    expect(rollDrop(fixedRng(0.95, 0), onlyErvas, tables)).toEqual({ itemId: 'ervas', rarity: 'comum' });
  });
});

describe('coleta só do que as receitas conhecidas usam', () => {
  const { hunter } = AREAS.floresta.outputs;
  const gatherer = ALL_PLANTS;

  it('só com o Bife: Carne Comum e Ervas, nada mais', () => {
    const filter = knownRecipeDropFilter([...gatherer, ...hunter], ['bife_temperado'], SIMULATION)!;
    expect([...filter.entries()]).toEqual([
      ['ervas', ['comum']],
      ['carne', ['comum']],
    ]);
    // Épico sorteado: cai na raridade permitida mais próxima.
    expect(rollDrop(fixedRng(0.99, 0), hunter, tables, filter)).toEqual({ itemId: 'carne', rarity: 'comum' });
    for (const roll of [0.1, 0.5, 0.7, 0.9, 0.99]) {
      expect(rollDrop(fixedRng(roll, 0.5), gatherer, tables, filter)).toEqual({ itemId: 'ervas', rarity: 'comum' });
    }
  });

  it('com o Filé, Especiarias e Carne rara/épica passam a vir', () => {
    const filter = knownRecipeDropFilter([...gatherer, ...hunter], ['bife_temperado', 'file_especiarias'], SIMULATION)!;
    expect(filter.get('carne')).toEqual(['comum', 'raro', 'epico']);
    expect(filter.get('especiarias')).toEqual(['raro', 'epico']);
    expect(filter.has('frutas')).toBe(false);
  });

  it('sem nenhuma receita que use a função, volta ao sorteio livre', () => {
    expect(knownRecipeDropFilter(hunter, ['salada_frutas'], SIMULATION)).toBeNull();
  });

  it('a regra vale na coleta do jogo e dá para desligar', () => {
    const state = playing(collection([0.01], [0.01]), 3);
    state.knownRecipes = ['bife_temperado'];
    state.generators.hunter.firstActionDone = true;
    state.generators.gatherer.firstActionDone = true;
    const on = step(state, 55, SIMULATION);
    const kinds = on.inventory.filter((x) => x).map((x) => `${x!.itemId}:${x!.rarity}`);
    expect(new Set(kinds)).toEqual(new Set(['carne:comum', 'ervas:comum']));
    const off = step(state, 55, { ...SIMULATION, collection: { onlyKnownRecipeIngredients: false } });
    expect(off.inventory.some((x) => x && x.itemId !== 'carne' && x.itemId !== 'ervas')).toBe(true);
  });
});

describe('coleta', () => {
  it('1ª ação do Caçador garante Carne Comum e a do Coletor garante Ervas', () => {
    // Com todas as receitas, sem a garantia viriam outras raridades e plantas em alguma semente.
    for (let seed = 1; seed <= 20; seed++) {
      const start = playing(collection([3], [3]), seed);
      start.knownRecipes = Object.keys(SIMULATION.recipes) as typeof start.knownRecipes;
      const r = step(start, 3, SIMULATION);
      expect(countItem(r.inventory, 'carne', 'comum')).toBe(1);
      expect(countItem(r.inventory, 'ervas', 'comum')).toBe(1);
      expect(r.generators.hunter.firstActionDone).toBe(true);
      expect(r.generators.gatherer.firstActionDone).toBe(true);
    }
  });

  it('depois da 1ª ação, a raridade é sorteada', () => {
    const first = completeCollection(collection([0]), 'hunter', 0, SIMULATION, fixedRng(0.99));
    expect(countItem(first.inventory, 'carne', 'comum')).toBe(1);
    // Próxima ação: 6 + 2 × 0,99 = 7,98s.
    expect(first.generators.hunter.timers[0]).toBeCloseTo(7.98);
    const second = completeCollection(first, 'hunter', 0, SIMULATION, fixedRng(0.99, 0, 0));
    expect(countItem(second.inventory, 'carne', 'epico')).toBe(1);
  });

  it('várias unidades trabalham em paralelo', () => {
    const r = step(playing(collection([2, 2, 2])), 2, SIMULATION);
    expect(r.stats.itemsCollected).toBe(3);
    expect(r.generators.hunter.timers).toHaveLength(3);
  });

  it('não coleta à noite', () => {
    const start = playing(collection([1], [1]));
    start.clock = { ...start.clock, phase: 'night', phaseRemaining: 45 };
    const r = step(start, 10, SIMULATION);
    expect(r.generators).toEqual(start.generators);
    expect(r.stats.itemsCollected).toBe(0);
  });

  it('estoque cheio: o item se perde e é contado', () => {
    const start = playing(collection([1]));
    for (let i = 0; i < 20; i++)
      start.inventory = addItem(start.inventory, 'frutas', 'incomum', 10, SIMULATION.inventory).inventory;
    const r = step(start, 1, SIMULATION);
    expect(r.stats.itemsLost).toBe(1);
    expect(r.stats.itemsCollected).toBe(0);
    expect(r.generators.hunter.firstActionDone).toBe(true);
  });
});

describe('áreas de coleta', () => {
  it('cada unidade traz o que a função dela encontra na sua área', () => {
    const areas = {
      ...AREAS,
      teste: { id: 'teste', name: 'Teste', outputs: { hunter: ['frutas'], gatherer: ['ervas'] } },
    } as unknown as typeof AREAS;
    const config = { ...SIMULATION, areas };
    const c = collection([0, 0]);
    c.generators.hunter = { ...c.generators.hunter, firstActionDone: true, areas: ['floresta', 'teste' as 'floresta'] };
    const a = completeCollection(c, 'hunter', 0, config, fixedRng(0.1, 0));
    expect(countItem(a.inventory, 'carne')).toBe(1);
    const b = completeCollection(c, 'hunter', 1, config, fixedRng(0.1, 0));
    expect(countItem(b.inventory, 'frutas')).toBe(1);
  });

  it('nova unidade começa na área padrão; dá para mudar uma ou todas', () => {
    let s = createInitialState(3);
    s.resources.gold = 100;
    s = act(s, { type: 'buyGenerator', generatorId: 'hunter' });
    s = act(s, { type: 'buyGenerator', generatorId: 'gatherer' });
    expect(s.generators.hunter.areas).toEqual(['floresta']);
    expect(s.generators.gatherer.areas).toEqual(['floresta']);
    s = act(s, { type: 'setCollectorArea', generatorId: 'hunter', index: 0, areaId: 'floresta' });
    expect(s.generators.hunter.areas).toEqual(['floresta']);
    const bad = applyAction(
      s,
      { type: 'setCollectorArea', generatorId: 'hunter', index: 3, areaId: 'floresta' },
      SIMULATION,
    );
    expect(bad.ok === false && bad.error).toBe('unknown-unit');
    const badArea = applyAction(s, { type: 'setAllCollectorsArea', areaId: 'lua' as 'floresta' }, SIMULATION);
    expect(badArea.ok === false && badArea.error).toBe('unknown-area');
    s = act(s, { type: 'setAllCollectorsArea', areaId: 'floresta' });
    expect(s.collectionArea).toBe('floresta');
  });
});

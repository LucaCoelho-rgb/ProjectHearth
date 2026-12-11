import { describe, expect, it } from 'vitest';
import { GENERATORS, SIMULATION } from '../data/balance';
import { ITEMS } from '../data/items';
import { RARITIES } from '../data/rarities';
import { addItem, countItem, createInventory } from './inventory';
import {
  applyCollection,
  getGeneratorCost,
  rollActionSeconds,
  rollDrop,
  rollRarity,
  type CollectionState,
} from './generators';
import { createSeededRng } from './rng';
import { fixedRng } from './test-utils';

const tables = { items: ITEMS, rarities: RARITIES };

const collection = (hunterTimers: number[], gathererTimers: number[] = []): CollectionState => ({
  generators: {
    hunter: { owned: hunterTimers.length, timers: hunterTimers, firstActionDone: false },
    gatherer: { owned: gathererTimers.length, timers: gathererTimers, firstActionDone: false },
  },
  inventory: createInventory(SIMULATION.inventory),
  itemsCollected: 0,
  itemsLost: 0,
});

describe('custo dos geradores', () => {
  it('escala como base × 1.15^quantidade, arredondado para baixo', () => {
    expect(getGeneratorCost(GENERATORS.hunter, 0)).toBe(10);
    expect(getGeneratorCost(GENERATORS.hunter, 1)).toBe(11);
    expect(getGeneratorCost(GENERATORS.gatherer, 2)).toBe(13);
  });
});

describe('sorteios', () => {
  it('tempo de ação entre 3s e 6s', () => {
    expect(rollActionSeconds(fixedRng(0), GENERATORS.hunter)).toBe(3);
    expect(rollActionSeconds(fixedRng(0.999999), GENERATORS.hunter)).toBeCloseTo(6);
  });

  it('raridade segue 50/25/15/10', () => {
    expect(rollRarity(fixedRng(0.49), RARITIES)).toBe('comum');
    expect(rollRarity(fixedRng(0.5), RARITIES)).toBe('incomum');
    expect(rollRarity(fixedRng(0.74), RARITIES)).toBe('incomum');
    expect(rollRarity(fixedRng(0.75), RARITIES)).toBe('raro');
    expect(rollRarity(fixedRng(0.9), RARITIES)).toBe('epico');
  });

  it('distribuição aproximada em muitas rolagens', () => {
    const rng = createSeededRng(1);
    const counts = { comum: 0, incomum: 0, raro: 0, epico: 0 };
    const n = 20_000;
    for (let i = 0; i < n; i++) counts[rollRarity(rng.next, RARITIES)]++;
    expect(counts.comum / n).toBeCloseTo(0.5, 1);
    expect(counts.incomum / n).toBeCloseTo(0.25, 1);
    expect(counts.raro / n).toBeCloseTo(0.15, 1);
    expect(counts.epico / n).toBeCloseTo(0.1, 1);
  });

  it('Coletor respeita as raridades válidas de cada planta', () => {
    // raridade comum → Ervas ou Frutas
    expect(rollDrop(fixedRng(0.1, 0), GENERATORS.gatherer, tables)).toEqual({ itemId: 'ervas', rarity: 'comum' });
    expect(rollDrop(fixedRng(0.1, 0.9), GENERATORS.gatherer, tables)).toEqual({ itemId: 'frutas', rarity: 'comum' });
    // incomum → Ervas Finas ou Frutas
    expect(rollDrop(fixedRng(0.6, 0), GENERATORS.gatherer, tables)).toEqual({ itemId: 'ervas_finas', rarity: 'incomum' });
    // raro/épico → só Especiarias
    expect(rollDrop(fixedRng(0.8, 0.5), GENERATORS.gatherer, tables)).toEqual({ itemId: 'especiarias', rarity: 'raro' });
    expect(rollDrop(fixedRng(0.95, 0.5), GENERATORS.gatherer, tables)).toEqual({ itemId: 'especiarias', rarity: 'epico' });
  });

  it('Caçador traz Carne em qualquer raridade', () => {
    expect(rollDrop(fixedRng(0.95, 0), GENERATORS.hunter, tables)).toEqual({ itemId: 'carne', rarity: 'epico' });
  });

  it('sem item na raridade sorteada, usa a raridade válida mais próxima', () => {
    const onlyErvas = { ...GENERATORS.gatherer, outputs: ['ervas'] as const };
    expect(rollDrop(fixedRng(0.95, 0), onlyErvas, tables)).toEqual({ itemId: 'ervas', rarity: 'comum' });
  });
});

describe('coleta', () => {
  it('1ª ação do Caçador garante Carne Comum e a do Coletor garante Ervas', () => {
    // RNG sempre 0.99: sem a garantia daria raridade Épica.
    const r = applyCollection(collection([3], [3]), 'day', 3, SIMULATION, fixedRng(0.99));
    expect(countItem(r.inventory, 'carne', 'comum')).toBe(1);
    expect(countItem(r.inventory, 'ervas', 'comum')).toBe(1);
    expect(r.generators.hunter.firstActionDone).toBe(true);
    expect(r.generators.gatherer.firstActionDone).toBe(true);
  });

  it('depois da 1ª ação, a raridade é sorteada', () => {
    const r = applyCollection(collection([1]), 'day', 1 + 3, SIMULATION, fixedRng(0.99, 0.99, 0));
    // 1ª ação garantida; próxima dura 3 + 3×0.99 = 5.97s → ainda não terminou
    expect(r.itemsCollected).toBe(1);
    const r2 = applyCollection(r, 'day', 3, SIMULATION, fixedRng(0.99, 0, 0));
    expect(countItem(r2.inventory, 'carne', 'epico')).toBe(1);
  });

  it('várias unidades trabalham em paralelo', () => {
    const r = applyCollection(collection([2, 2, 2]), 'day', 2, SIMULATION, fixedRng(0.1));
    expect(r.itemsCollected).toBe(3);
    expect(r.generators.hunter.timers).toHaveLength(3);
  });

  it('não coleta à noite', () => {
    const start = collection([1], [1]);
    expect(applyCollection(start, 'night', 10, SIMULATION, fixedRng(0.5))).toEqual(start);
  });

  it('estoque cheio: o item se perde e é contado', () => {
    const start = collection([1]);
    let inv = start.inventory;
    for (let i = 0; i < 20; i++) inv = addItem(inv, 'frutas', 'incomum', 10, SIMULATION.inventory).inventory;
    const r = applyCollection({ ...start, inventory: inv }, 'day', 1, SIMULATION, fixedRng(0.5));
    expect(r.itemsLost).toBe(1);
    expect(r.itemsCollected).toBe(0);
    expect(r.generators.hunter.firstActionDone).toBe(true);
  });
});

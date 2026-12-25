import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import { RECIPES } from '../data/recipes';
import { addItem, countItem, createInventory, type Inventory } from './inventory';
import {
  cancelOrder,
  consumeIngredients,
  createKitchen,
  deliverReady,
  dishRarities,
  elapseKitchen,
  maxCookTimes,
  nextKitchenEvent,
  orderCook,
  planCook,
  type KitchenState,
} from './kitchen';
import { fixedRng } from './test-utils';

/** Consome os ingredientes e guarda o prato direto (sem tempo), como a cozinha faz ao terminar. */
const cook = (
  i: Inventory,
  recipe: (typeof RECIPES)[keyof typeof RECIPES],
  rarity: Parameters<typeof planCook>[2],
  cfg = SIMULATION,
) => {
  const c = consumeIngredients(i, recipe, rarity, cfg.rarities);
  if (!c) return { ok: false as const, error: 'missing-ingredients' as const };
  const added = addItem(c.inventory, recipe.dishId, rarity, 1, cfg.inventory);
  if (added.lost > 0) return { ok: false as const, error: 'inventory-full' as const };
  return { ok: true as const, inventory: added.inventory };
};

const inv = (...items: [Parameters<typeof addItem>[1], Parameters<typeof addItem>[2], number][]): Inventory => {
  let i = createInventory(SIMULATION.inventory);
  for (const [id, r, q] of items) i = addItem(i, id, r, q, SIMULATION.inventory).inventory;
  return i;
};

describe('cozinha', () => {
  it('raridades possíveis de cada prato', () => {
    expect(dishRarities(RECIPES.bife_temperado)).toEqual(['comum']);
    expect(dishRarities(RECIPES.carne_cozida_fina)).toEqual(['incomum']);
    expect(dishRarities(RECIPES.file_especiarias)).toEqual(['raro', 'epico']);
    expect(dishRarities(RECIPES.salada_frutas)).toEqual(['comum', 'incomum']);
  });

  it('Bife Temperado: 1 Carne Comum + 1 Ervas → 1 Bife Comum', () => {
    const r = cook(inv(['carne', 'comum', 2], ['ervas', 'comum', 1]), RECIPES.bife_temperado, 'comum', SIMULATION);
    if (!r.ok) throw new Error(r.error);
    expect(countItem(r.inventory, 'carne')).toBe(1);
    expect(countItem(r.inventory, 'ervas')).toBe(0);
    expect(countItem(r.inventory, 'bife_temperado', 'comum')).toBe(1);
  });

  it('Bife não aceita Carne Incomum', () => {
    const r = cook(inv(['carne', 'incomum', 1], ['ervas', 'comum', 1]), RECIPES.bife_temperado, 'comum', SIMULATION);
    expect(r).toEqual({ ok: false, error: 'missing-ingredients' });
  });

  it('Filé à Especiarias tem a raridade da Carne e usa a Especiaria mais comum disponível', () => {
    const start = inv(['carne', 'epico', 1], ['especiarias', 'epico', 1], ['especiarias', 'raro', 1]);
    expect(planCook(start, RECIPES.file_especiarias, 'epico', SIMULATION.rarities)).toEqual([
      { itemId: 'carne', rarity: 'epico', quantity: 1 },
      { itemId: 'especiarias', rarity: 'raro', quantity: 1 },
    ]);
    expect(planCook(start, RECIPES.file_especiarias, 'raro', SIMULATION.rarities)).toBeNull();
    const r = cook(start, RECIPES.file_especiarias, 'epico', SIMULATION);
    expect(r.ok && countItem(r.inventory, 'file_especiarias', 'epico')).toBe(1);
  });

  it('Salada de Frutas exige 2 Frutas da mesma raridade', () => {
    const mixed = inv(['frutas', 'comum', 1], ['frutas', 'incomum', 1]);
    expect(cook(mixed, RECIPES.salada_frutas, 'comum', SIMULATION).ok).toBe(false);
    expect(cook(mixed, RECIPES.salada_frutas, 'incomum', SIMULATION).ok).toBe(false);
    const r = cook(inv(['frutas', 'incomum', 2]), RECIPES.salada_frutas, 'incomum', SIMULATION);
    expect(r.ok && countItem(r.inventory, 'salada_frutas', 'incomum')).toBe(1);
  });

  it('prato empilha até 10 no estoque e não cozinha se não couber', () => {
    const small = { ...SIMULATION, inventory: { slotCount: 2, maxStack: 10 } };
    let i = createInventory(small.inventory);
    i = addItem(i, 'carne', 'comum', 1, small.inventory).inventory;
    i = addItem(i, 'ervas', 'comum', 1, small.inventory).inventory;
    // Os dois slots estão ocupados, mas cozinhar libera os dois ingredientes.
    const ok = cook(i, RECIPES.bife_temperado, 'comum', small);
    expect(ok.ok).toBe(true);

    let full = createInventory(small.inventory);
    full = addItem(full, 'carne', 'comum', 10, small.inventory).inventory;
    full = addItem(full, 'ervas', 'comum', 10, small.inventory).inventory;
    expect(cook(full, RECIPES.bife_temperado, 'comum', small)).toEqual({ ok: false, error: 'inventory-full' });
  });
});

describe('fila da cozinha', () => {
  const bifes = (n: number) => inv(['carne', 'comum', n], ['ervas', 'comum', n]);

  it('pedido consome os ingredientes na hora e entra na fila com tempo da faixa da raridade', () => {
    const r = orderCook(bifes(2), createKitchen(), RECIPES.bife_temperado, 'comum', 1, SIMULATION, fixedRng(0.5));
    if (!r.ok) throw new Error(r.error);
    expect(countItem(r.inventory, 'carne')).toBe(1);
    expect(r.kitchen.queue).toHaveLength(1);
    expect(r.kitchen.queue[0]!.remaining).toBe(4); // comum: 3–5s
    const epic = orderCook(
      inv(['carne', 'epico', 1], ['especiarias', 'raro', 1]),
      createKitchen(),
      RECIPES.file_especiarias,
      'epico',
      1,
      SIMULATION,
      fixedRng(0),
    );
    expect(epic.ok && epic.kitchen.queue[0]!.remaining).toBe(16); // épico: 16–24s
  });

  it('o multiplicador da cozinha encurta o tempo (para upgrades futuros)', () => {
    const fast: KitchenState = { queue: [], drinks: [], timeMultiplier: 0.5 };
    const r = orderCook(bifes(1), fast, RECIPES.bife_temperado, 'comum', 1, SIMULATION, fixedRng(0));
    expect(r.ok && r.kitchen.queue[0]!.remaining).toBe(1.5);
  });

  it('lote de 5 é tudo ou nada', () => {
    expect(maxCookTimes(bifes(4), RECIPES.bife_temperado, 'comum', SIMULATION.rarities, 10)).toBe(4);
    expect(orderCook(bifes(4), createKitchen(), RECIPES.bife_temperado, 'comum', 5, SIMULATION, fixedRng(0))).toEqual({
      ok: false,
      error: 'missing-ingredients',
    });
    const r = orderCook(bifes(5), createKitchen(), RECIPES.bife_temperado, 'comum', 5, SIMULATION, fixedRng(0));
    expect(r.ok && r.kitchen.queue).toHaveLength(5);
    expect(r.ok && countItem(r.inventory, 'carne')).toBe(0);
  });

  it('respeita o limite da fila', () => {
    const full: KitchenState = {
      timeMultiplier: 1,
      drinks: [],
      queue: Array.from({ length: SIMULATION.cooking.queueLimit }, () => ({
        recipeId: 'bife_temperado' as const,
        rarity: 'comum' as const,
        ingredients: [],
        remaining: 3,
      })),
    };
    expect(orderCook(bifes(1), full, RECIPES.bife_temperado, 'comum', 1, SIMULATION, fixedRng(0))).toEqual({
      ok: false,
      error: 'queue-full',
    });
  });

  it('só o primeiro da fila cozinha; pronto vai para o estoque; sem espaço, espera', () => {
    const r = orderCook(bifes(2), createKitchen(), RECIPES.bife_temperado, 'comum', 2, SIMULATION, fixedRng(0));
    if (!r.ok) throw new Error(r.error);
    let k = elapseKitchen(r.kitchen, 3, SIMULATION.cooking);
    expect(k.queue.map((o) => o.remaining)).toEqual([0, 3]);
    const d = deliverReady(r.inventory, k, SIMULATION);
    expect(d.delivered).toBe(1);
    expect(countItem(d.inventory, 'bife_temperado')).toBe(1);
    expect(d.kitchen.queue).toHaveLength(1);

    const small = { ...SIMULATION, inventory: { slotCount: 1, maxStack: 10 } };
    let full = createInventory(small.inventory);
    full = addItem(full, 'frutas', 'comum', 1, small.inventory).inventory;
    k = elapseKitchen(r.kitchen, 3, SIMULATION.cooking);
    expect(deliverReady(full, k, small).delivered).toBe(0);
  });

  it('com mais de uma linha, um prato pronto sem espaço não segura o outro que cabe', () => {
    const config = {
      ...SIMULATION,
      cooking: { ...SIMULATION.cooking, lines: 2 },
      inventory: { slotCount: 1, maxStack: 10 },
    };
    const stock = addItem(createInventory(config.inventory), 'salada_frutas', 'comum', 1, config.inventory).inventory;
    const ready = { rarity: 'comum', ingredients: [], remaining: 0 } as const;
    const queue = [
      { ...ready, recipeId: 'bife_temperado' as const, ingredients: [] },
      { ...ready, recipeId: 'salada_frutas' as const, ingredients: [] },
    ];
    const d = deliverReady(stock, { ...createKitchen(), queue }, config);
    expect(countItem(d.inventory, 'salada_frutas')).toBe(2);
    expect(d.kitchen.queue.map((o) => o.recipeId)).toEqual(['bife_temperado']);
  });

  it('cancelar devolve os ingredientes', () => {
    const r = orderCook(bifes(1), createKitchen(), RECIPES.bife_temperado, 'comum', 1, SIMULATION, fixedRng(0));
    if (!r.ok) throw new Error(r.error);
    const c = cancelOrder(r.inventory, r.kitchen, 0, SIMULATION.inventory);
    expect(c && countItem(c.inventory, 'carne', 'comum')).toBe(1);
    expect(c && countItem(c.inventory, 'ervas', 'comum')).toBe(1);
    expect(c?.kitchen.queue).toEqual([]);
    expect(cancelOrder(r.inventory, r.kitchen, 5, SIMULATION.inventory)).toBeNull();
  });

  it('bebidas vão para a fila própria, sem o Fogão', () => {
    const fast: KitchenState = { queue: [], drinks: [], timeMultiplier: 0.5 };
    const r = orderCook(inv(['cevada', 'comum', 2]), fast, RECIPES.cerveja, 'comum', 1, SIMULATION, fixedRng(0));
    if (!r.ok) throw new Error(r.error);
    expect(r.kitchen.queue).toEqual([]);
    expect(r.kitchen.drinks).toHaveLength(1);
    expect(r.kitchen.drinks[0]!.remaining).toBe(3); // comum: 3–5s, sem o multiplicador dos pratos
    expect(countItem(r.inventory, 'cevada')).toBe(0);
    const c = cancelOrder(r.inventory, r.kitchen, 0, SIMULATION.inventory, 'drink');
    expect(c && countItem(c.inventory, 'cevada', 'comum')).toBe(2);
    expect(c?.kitchen.drinks).toEqual([]);
  });

  it('fila de bebidas tem limite próprio (5)', () => {
    const order = { recipeId: 'cerveja' as const, rarity: 'comum' as const, ingredients: [], remaining: 3 };
    const k: KitchenState = { queue: [], drinks: Array.from({ length: 5 }, () => order), timeMultiplier: 1 };
    expect(orderCook(inv(['cevada', 'comum', 2]), k, RECIPES.cerveja, 'comum', 1, SIMULATION, fixedRng(0))).toEqual({
      ok: false,
      error: 'queue-full',
    });
    // A fila de pratos continua livre.
    const r = orderCook(bifes(1), k, RECIPES.bife_temperado, 'comum', 1, SIMULATION, fixedRng(0));
    expect(r.ok).toBe(true);
  });

  it('pratos e bebidas cozinham ao mesmo tempo; linhas extras preparam mais pratos', () => {
    const dish = { recipeId: 'bife_temperado' as const, rarity: 'comum' as const, ingredients: [], remaining: 3 };
    const drink = { recipeId: 'cerveja' as const, rarity: 'comum' as const, ingredients: [], remaining: 4 };
    const k: KitchenState = { queue: [dish, dish, dish], drinks: [drink, drink], timeMultiplier: 1 };
    const one = elapseKitchen(k, 2, SIMULATION.cooking);
    expect(one.queue.map((o) => o.remaining)).toEqual([1, 3, 3]);
    expect(one.drinks.map((o) => o.remaining)).toEqual([2, 4]);
    const twoLines = { ...SIMULATION.cooking, lines: 2 };
    expect(elapseKitchen(k, 2, twoLines).queue.map((o) => o.remaining)).toEqual([1, 1, 3]);
    expect(nextKitchenEvent(k, SIMULATION.cooking)).toBe(3);
    expect(nextKitchenEvent({ ...k, queue: [] }, SIMULATION.cooking)).toBe(4);
  });
});

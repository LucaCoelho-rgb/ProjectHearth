/**
 * Cozinha: preparo prévio de pratos a partir do estoque. Funções puras.
 *
 * Pedir um prato consome os ingredientes na hora e põe o pedido numa fila. Há duas filas:
 * pratos e bebidas (v0.2.12), cada uma com seu limite e suas linhas (pedidos preparados ao
 * mesmo tempo: os primeiros da fila). O tempo é sorteado numa faixa que cresce com a
 * raridade e, nos pratos, multiplicado por `timeMultiplier` (Fogão).
 * Pronto, o item vai para o estoque unificado; se não couber, a linha espera com ele
 * pronto até abrir espaço.
 */
import type { ItemDef, ItemId } from '../data/items';
import type { RarityDef, RarityId } from '../data/rarities';
import type { RecipeDef, RecipeId } from '../data/recipes';
import { addItem, countItem, removeItem, type Inventory, type InventoryConfig } from './inventory';
import { rollBetween, type Rng } from './rng';

export interface KitchenTables {
  recipes: Record<RecipeId, RecipeDef>;
  items: Record<ItemId, ItemDef>;
  rarities: Record<RarityId, RarityDef>;
  inventory: InventoryConfig;
}

/** Um ingrediente a consumir: item, raridade e quantidade. */
export interface Ingredient {
  itemId: ItemId;
  rarity: RarityId;
  quantity: number;
}

/** Raridades possíveis do prato de uma receita. */
export function dishRarities(recipe: RecipeDef): RarityId[] {
  if (recipe.rarity.kind === 'fixed') return [recipe.rarity.rarity];
  return [...(recipe.requirements[recipe.rarity.index]?.rarities ?? [])];
}

/**
 * Escolhe os ingredientes para cozinhar `recipe` na raridade `rarity`.
 * O ingrediente que define a raridade usa exatamente ela; os demais usam a
 * raridade mais baixa com estoque suficiente (guardando os mais raros).
 * Devolve `null` se faltar algo.
 */
export function planCook(
  inventory: Inventory,
  recipe: RecipeDef,
  rarity: RarityId,
  rarities: Record<RarityId, RarityDef>,
): Ingredient[] | null {
  if (!dishRarities(recipe).includes(rarity)) return null;
  const plan: Ingredient[] = [];
  // Conta o que já foi reservado, caso duas exigências usem o mesmo item.
  const reserved = (itemId: ItemId, r: RarityId) =>
    plan.filter((p) => p.itemId === itemId && p.rarity === r).reduce((n, p) => n + p.quantity, 0);

  for (const [index, req] of recipe.requirements.entries()) {
    const options =
      recipe.rarity.kind === 'fromRequirement' && recipe.rarity.index === index
        ? [rarity]
        : [...req.rarities].sort((a, b) => rarities[a].tier - rarities[b].tier);
    const chosen = options.find((r) => countItem(inventory, req.itemId, r) - reserved(req.itemId, r) >= req.quantity);
    if (!chosen) return null;
    plan.push({ itemId: req.itemId, rarity: chosen, quantity: req.quantity });
  }
  return plan;
}

export interface CookingConfig {
  /** Faixa de tempo de preparo (segundos) por raridade do prato. */
  secondsByRarity: Record<RarityId, { min: number; max: number }>;
  /** Máximo de pedidos na fila de pratos (incluindo os que estão no fogo). */
  queueLimit: number;
  /** Pratos preparados ao mesmo tempo (Linhas de produção somam). */
  lines: number;
  /** Máximo de pedidos na fila de bebidas. */
  drinkQueueLimit: number;
  /** Bebidas preparadas ao mesmo tempo. */
  drinkLines: number;
  /** Tamanhos de lote oferecidos além de 1 (ex.: 5x e 10x). */
  batchSizes: readonly number[];
}

/** Pedido numa fila da cozinha. Os primeiros (até o número de linhas) estão sendo preparados. */
export interface CookOrder {
  recipeId: RecipeId;
  rarity: RarityId;
  /** Ingredientes já consumidos (devolvidos se o pedido for cancelado). */
  ingredients: Ingredient[];
  /** Segundos de preparo restantes; 0 = pronto, esperando espaço no estoque. */
  remaining: number;
}

/** Qual fila: pratos ou bebidas. */
export type KitchenQueueId = 'dish' | 'drink';

export interface KitchenState {
  /** Fila de pratos. */
  queue: CookOrder[];
  /** Fila de bebidas. */
  drinks: CookOrder[];
  /** Multiplicador do tempo de preparo (1 = normal; upgrades reduzem). */
  timeMultiplier: number;
}

export function createKitchen(): KitchenState {
  return { queue: [], drinks: [], timeMultiplier: 1 };
}

/** Sorteia o tempo de preparo de um prato. */
export function rollCookSeconds(rng: Rng, rarity: RarityId, config: CookingConfig, multiplier: number): number {
  const range = config.secondsByRarity[rarity];
  return Math.max(0.1, rollBetween(rng, range.min, range.max) * multiplier);
}

export type CookError = 'missing-ingredients' | 'queue-full';

/** Quantas vezes (até `limit`) dá para cozinhar a receita com o estoque atual. */
export function maxCookTimes(
  inventory: Inventory,
  recipe: RecipeDef,
  rarity: RarityId,
  rarities: Record<RarityId, RarityDef>,
  limit: number,
): number {
  let inv = inventory;
  for (let n = 0; n < limit; n++) {
    const next = consumeIngredients(inv, recipe, rarity, rarities);
    if (!next) return n;
    inv = next.inventory;
  }
  return limit;
}

/** Tira do estoque os ingredientes de 1 prato; null se faltar algo. */
export function consumeIngredients(
  inventory: Inventory,
  recipe: RecipeDef,
  rarity: RarityId,
  rarities: Record<RarityId, RarityDef>,
): { inventory: Inventory; ingredients: Ingredient[] } | null {
  const plan = planCook(inventory, recipe, rarity, rarities);
  if (!plan) return null;
  let next: Inventory = inventory;
  for (const ing of plan) {
    const removed = removeItem(next, ing.itemId, ing.rarity, ing.quantity);
    if (!removed) return null;
    next = removed;
  }
  return { inventory: next, ingredients: plan };
}

export type OrderResult = { ok: true; inventory: Inventory; kitchen: KitchenState } | { ok: false; error: CookError };

/** Fila, limite, linhas e multiplicador de tempo de uma categoria de receita. */
export function queueOf(kitchen: KitchenState, id: KitchenQueueId): CookOrder[] {
  return id === 'drink' ? kitchen.drinks : kitchen.queue;
}

function withQueue(kitchen: KitchenState, id: KitchenQueueId, orders: CookOrder[]): KitchenState {
  return id === 'drink' ? { ...kitchen, drinks: orders } : { ...kitchen, queue: orders };
}

export function queueLimit(id: KitchenQueueId, config: CookingConfig): number {
  return id === 'drink' ? config.drinkQueueLimit : config.queueLimit;
}

export function queueLines(id: KitchenQueueId, config: CookingConfig): number {
  return Math.max(1, id === 'drink' ? config.drinkLines : config.lines);
}

/** Pede `times` itens da receita: consome todos os ingredientes agora e põe os pedidos na fila dela. Tudo ou nada. */
export function orderCook(
  inventory: Inventory,
  kitchen: KitchenState,
  recipe: RecipeDef,
  rarity: RarityId,
  times: number,
  tables: KitchenTables & { cooking: CookingConfig },
  rng: Rng,
): OrderResult {
  const n = Math.floor(times);
  if (!(n >= 1)) return { ok: false, error: 'missing-ingredients' };
  const id: KitchenQueueId = recipe.category;
  const current = queueOf(kitchen, id);
  if (current.length + n > queueLimit(id, tables.cooking)) return { ok: false, error: 'queue-full' };
  // O Fogão acelera só os pratos.
  const multiplier = id === 'dish' ? kitchen.timeMultiplier : 1;
  let inv = inventory;
  const orders: CookOrder[] = [];
  for (let i = 0; i < n; i++) {
    const consumed = consumeIngredients(inv, recipe, rarity, tables.rarities);
    if (!consumed) return { ok: false, error: 'missing-ingredients' };
    inv = consumed.inventory;
    orders.push({
      recipeId: recipe.id,
      rarity,
      ingredients: consumed.ingredients,
      remaining: rollCookSeconds(rng, rarity, tables.cooking, multiplier),
    });
  }
  return { ok: true, inventory: inv, kitchen: withQueue(kitchen, id, [...current, ...orders]) };
}

/** Cancela o pedido `index` da fila `id` e devolve os ingredientes. Recusa se não couberem no estoque. */
export function cancelOrder(
  inventory: Inventory,
  kitchen: KitchenState,
  index: number,
  config: InventoryConfig,
  id: KitchenQueueId = 'dish',
): { inventory: Inventory; kitchen: KitchenState } | null {
  const orders = queueOf(kitchen, id);
  const order = orders[index];
  if (!order) return null;
  let inv = inventory;
  for (const ing of order.ingredients) {
    const added = addItem(inv, ing.itemId, ing.rarity, ing.quantity, config);
    if (added.lost > 0) return null;
    inv = added.inventory;
  }
  return {
    inventory: inv,
    kitchen: withQueue(
      kitchen,
      id,
      orders.filter((_, i) => i !== index),
    ),
  };
}

/** Desconta tempo dos pedidos nas linhas ativas (os primeiros de cada fila). */
export function elapseKitchen(kitchen: KitchenState, seconds: number, config: CookingConfig): KitchenState {
  if (!(seconds > 0)) return kitchen;
  const tick = (orders: CookOrder[], lines: number) =>
    orders.some((o, i) => i < lines && o.remaining > 0)
      ? orders.map((o, i) =>
          i < lines && o.remaining > 0 ? { ...o, remaining: Math.max(0, o.remaining - seconds) } : o,
        )
      : orders;
  const queue = tick(kitchen.queue, queueLines('dish', config));
  const drinks = tick(kitchen.drinks, queueLines('drink', config));
  return queue === kitchen.queue && drinks === kitchen.drinks ? kitchen : { ...kitchen, queue, drinks };
}

/** Segundos até o próximo pedido ficar pronto numa linha ativa, ou null. */
export function nextKitchenEvent(kitchen: KitchenState, config: CookingConfig): number | null {
  let t: number | null = null;
  for (const id of ['dish', 'drink'] as const) {
    queueOf(kitchen, id).forEach((o, i) => {
      if (i < queueLines(id, config) && o.remaining > 1e-9 && (t === null || o.remaining < t)) t = o.remaining;
    });
  }
  return t;
}

/**
 * Entrega no estoque os itens prontos das linhas ativas, na ordem da fila. O que não cabe espera.
 * Devolve quantos foram entregues.
 */
export function deliverReady(
  inventory: Inventory,
  kitchen: KitchenState,
  tables: KitchenTables & { cooking: CookingConfig },
): { inventory: Inventory; kitchen: KitchenState; delivered: number } {
  let inv = inventory;
  let next = kitchen;
  let delivered = 0;
  for (const id of ['dish', 'drink'] as const) {
    let orders = queueOf(next, id);
    for (let i = 0; i < Math.min(orders.length, queueLines(id, tables.cooking));) {
      const order = orders[i]!;
      if (order.remaining > 1e-9) {
        i++;
        continue;
      }
      const added = addItem(inv, tables.recipes[order.recipeId].dishId, order.rarity, 1, tables.inventory);
      if (added.lost > 0) {
        i++; // não cabe: espera na linha, sem segurar os outros prontos
        continue;
      }
      inv = added.inventory;
      orders = orders.filter((_, j) => j !== i);
      delivered++;
    }
    if (orders !== queueOf(next, id)) next = withQueue(next, id, orders);
  }
  return delivered > 0 ? { inventory: inv, kitchen: next, delivered } : { inventory, kitchen, delivered };
}

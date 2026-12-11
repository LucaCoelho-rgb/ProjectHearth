/**
 * Cozinha: preparo prévio de pratos a partir do estoque. Funções puras.
 *
 * Pedir um prato consome os ingredientes na hora e põe o pedido numa fila. A cozinha
 * prepara um pedido por vez; o tempo é sorteado numa faixa que cresce com a raridade
 * do prato e multiplicado por `timeMultiplier` (upgrades futuros reduzem esse fator).
 * Pronto, o prato vai para o estoque unificado; se não couber, a cozinha espera
 * com o prato pronto até abrir espaço.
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
  /** Máximo de pedidos na fila (incluindo o que está no fogo). */
  queueLimit: number;
  /** Tamanhos de lote oferecidos além de 1 (ex.: 5x e 10x). */
  batchSizes: readonly number[];
}

/** Pedido na fila da cozinha. O primeiro da fila é o que está sendo preparado. */
export interface CookOrder {
  recipeId: RecipeId;
  rarity: RarityId;
  /** Ingredientes já consumidos (devolvidos se o pedido for cancelado). */
  ingredients: Ingredient[];
  /** Segundos de preparo restantes; 0 = pronto, esperando espaço no estoque. */
  remaining: number;
}

export interface KitchenState {
  queue: CookOrder[];
  /** Multiplicador do tempo de preparo (1 = normal; upgrades reduzem). */
  timeMultiplier: number;
}

export function createKitchen(): KitchenState {
  return { queue: [], timeMultiplier: 1 };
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

/** Pede `times` pratos: consome todos os ingredientes agora e põe os pedidos na fila. Tudo ou nada. */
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
  if (kitchen.queue.length + n > tables.cooking.queueLimit) return { ok: false, error: 'queue-full' };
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
      remaining: rollCookSeconds(rng, rarity, tables.cooking, kitchen.timeMultiplier),
    });
  }
  return { ok: true, inventory: inv, kitchen: { ...kitchen, queue: [...kitchen.queue, ...orders] } };
}

/** Cancela o pedido `index` e devolve os ingredientes. Recusa se não couberem no estoque. */
export function cancelOrder(
  inventory: Inventory,
  kitchen: KitchenState,
  index: number,
  config: InventoryConfig,
): { inventory: Inventory; kitchen: KitchenState } | null {
  const order = kitchen.queue[index];
  if (!order) return null;
  let inv = inventory;
  for (const ing of order.ingredients) {
    const added = addItem(inv, ing.itemId, ing.rarity, ing.quantity, config);
    if (added.lost > 0) return null;
    inv = added.inventory;
  }
  return { inventory: inv, kitchen: { ...kitchen, queue: kitchen.queue.filter((_, i) => i !== index) } };
}

/** Desconta tempo do pedido no fogo. */
export function elapseKitchen(kitchen: KitchenState, seconds: number): KitchenState {
  const head = kitchen.queue[0];
  if (!head || !(seconds > 0) || head.remaining <= 0) return kitchen;
  return {
    ...kitchen,
    queue: [{ ...head, remaining: Math.max(0, head.remaining - seconds) }, ...kitchen.queue.slice(1)],
  };
}

/**
 * Entrega no estoque os pratos prontos do começo da fila, enquanto couberem.
 * Devolve quantos foram entregues.
 */
export function deliverReady(
  inventory: Inventory,
  kitchen: KitchenState,
  tables: KitchenTables,
): { inventory: Inventory; kitchen: KitchenState; delivered: number } {
  let inv = inventory;
  let queue = kitchen.queue;
  let delivered = 0;
  while (queue.length > 0 && queue[0]!.remaining <= 1e-9) {
    const head = queue[0]!;
    const added = addItem(inv, tables.recipes[head.recipeId].dishId, head.rarity, 1, tables.inventory);
    if (added.lost > 0) break;
    inv = added.inventory;
    queue = queue.slice(1);
    delivered++;
  }
  return delivered > 0
    ? { inventory: inv, kitchen: { ...kitchen, queue }, delivered }
    : { inventory, kitchen, delivered };
}

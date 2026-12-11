/**
 * Cozinha: preparo prévio de pratos a partir do estoque. Funções puras.
 * O prato pronto vai para o mesmo estoque unificado (pilhas de até `maxStack`).
 */
import type { ItemDef, ItemId } from '../data/items';
import type { RarityDef, RarityId } from '../data/rarities';
import type { RecipeDef, RecipeId } from '../data/recipes';
import { addItem, countItem, removeItem, type Inventory, type InventoryConfig } from './inventory';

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
    const chosen = options.find(
      (r) => countItem(inventory, req.itemId, r) - reserved(req.itemId, r) >= req.quantity,
    );
    if (!chosen) return null;
    plan.push({ itemId: req.itemId, rarity: chosen, quantity: req.quantity });
  }
  return plan;
}

export type CookError = 'missing-ingredients' | 'inventory-full';

export type CookResult = { ok: true; inventory: Inventory } | { ok: false; error: CookError };

/** Consome os ingredientes e guarda 1 prato. Se o prato não couber, nada muda. */
export function cook(
  inventory: Inventory,
  recipe: RecipeDef,
  rarity: RarityId,
  tables: KitchenTables,
): CookResult {
  const plan = planCook(inventory, recipe, rarity, tables.rarities);
  if (!plan) return { ok: false, error: 'missing-ingredients' };
  let next: Inventory = inventory;
  for (const ing of plan) {
    const removed = removeItem(next, ing.itemId, ing.rarity, ing.quantity);
    if (!removed) return { ok: false, error: 'missing-ingredients' };
    next = removed;
  }
  const added = addItem(next, recipe.dishId, rarity, 1, tables.inventory);
  if (added.lost > 0) return { ok: false, error: 'inventory-full' };
  return { ok: true, inventory: added.inventory };
}

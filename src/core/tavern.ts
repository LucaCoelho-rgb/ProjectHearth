/**
 * Taverna: cardápio e fluxo de clientes. Funções puras.
 *
 * Durante o Dia passa 1 cliente a cada `arrivalSeconds`. Ele olha um prato do cardápio
 * que tenha estoque (sorteado entre eles) e entra com chance
 * `baseChance × (1 / fatorDePreço)^exponent`, limitada a [minChance, maxChance].
 * Ao entrar, tira 1 unidade do estoque (a de raridade mais baixa), come por
 * `eatingSeconds` e paga o preço ao terminar.
 */
import type { ItemId } from '../data/items';
import type { RarityDef, RarityId } from '../data/rarities';
import type { RecipeDef, RecipeId } from '../data/recipes';
import { countItem, removeItem, type Inventory } from './inventory';
import { pickUniform, type Rng } from './rng';

export interface MenuConfig {
  /** Slots do cardápio (2 no início). */
  slots: number;
  /** Fator de preço sobre o recomendado: 1 = preço recomendado. */
  priceFactor: { min: number; max: number; step: number; default: number };
}

export interface CustomerConfig {
  arrivalSeconds: number;
  eatingSeconds: number;
  baseChance: number;
  exponent: number;
  minChance: number;
  maxChance: number;
}

/** Prato no cardápio com o fator de preço escolhido pelo jogador. */
export interface MenuEntry {
  recipeId: RecipeId;
  priceFactor: number;
}

export type Menu = (MenuEntry | null)[];

/** Cliente sentado comendo. */
export interface Diner {
  dishId: ItemId;
  rarity: RarityId;
  /** Ouro pago ao terminar. */
  price: number;
  /** Segundos de refeição restantes. */
  remaining: number;
}

export interface TavernState {
  /** Segundos até o próximo cliente passar. */
  nextCustomerIn: number;
  diners: Diner[];
}

export interface TavernTables {
  recipes: Record<RecipeId, RecipeDef>;
  rarities: Record<RarityId, RarityDef>;
  customers: CustomerConfig;
}

export function createTavern(config: CustomerConfig): TavernState {
  return { nextCustomerIn: config.arrivalSeconds, diners: [] };
}

export function createMenu(config: MenuConfig): Menu {
  return Array.from({ length: config.slots }, () => null);
}

/** Chance de um cliente entrar dado o fator de preço (preço escolhido / recomendado). */
export function entryChance(priceFactor: number, config: CustomerConfig): number {
  const ratio = priceFactor > 0 ? 1 / priceFactor : Infinity;
  const raw = config.baseChance * Math.pow(ratio, config.exponent);
  return Math.min(config.maxChance, Math.max(config.minChance, raw));
}

/** Preço cobrado por um prato numa raridade com um fator de preço (mínimo 1). */
export function dishPrice(recipe: RecipeDef, rarity: RarityId, priceFactor: number): number {
  const recommended = recipe.recommendedPrice[rarity] ?? 0;
  return Math.max(1, Math.round(recommended * priceFactor));
}

/** Raridade mais baixa do prato com estoque, ou `null`. */
export function lowestStockRarity(
  inventory: readonly Inventory[number][],
  recipe: RecipeDef,
  rarities: Record<RarityId, RarityDef>,
): RarityId | null {
  const options = (Object.keys(recipe.recommendedPrice) as RarityId[])
    .filter((r) => countItem(inventory, recipe.dishId, r) > 0)
    .sort((a, b) => rarities[a].tier - rarities[b].tier);
  return options[0] ?? null;
}

export type ArrivalOutcome = 'entered' | 'declined' | 'no-stock';

export interface ArrivalResult {
  outcome: ArrivalOutcome;
  inventory: Inventory;
  diner: Diner | null;
}

/** Resolve a passagem de um cliente pela porta. Só usa o RNG se houver prato com estoque. */
export function resolveArrival(
  inventory: Inventory,
  menu: readonly (MenuEntry | null)[],
  tables: TavernTables,
  rng: Rng,
): ArrivalResult {
  const available = menu.filter(
    (e): e is MenuEntry =>
      e !== null && lowestStockRarity(inventory, tables.recipes[e.recipeId], tables.rarities) !== null,
  );
  if (available.length === 0) return { outcome: 'no-stock', inventory, diner: null };

  const entry = pickUniform(rng, available);
  if (rng() >= entryChance(entry.priceFactor, tables.customers)) {
    return { outcome: 'declined', inventory, diner: null };
  }
  const recipe = tables.recipes[entry.recipeId];
  const rarity = lowestStockRarity(inventory, recipe, tables.rarities)!;
  const next = removeItem(inventory, recipe.dishId, rarity, 1)!;
  return {
    outcome: 'entered',
    inventory: next,
    diner: {
      dishId: recipe.dishId,
      rarity,
      price: dishPrice(recipe, rarity, entry.priceFactor),
      remaining: tables.customers.eatingSeconds,
    },
  };
}

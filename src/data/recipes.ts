/**
 * Receitas do Bloco 2. Cada receita gera 1 prato (item `kind: 'dish'`) no estoque.
 * O preço recomendado é calculado pelos ingredientes (B3, v0.3.28; ver `priceOf`).
 */
import type { ItemId } from './items';
import { RECIPE_PRICING } from './balance/tavern';
import type { RarityId } from './rarities';

export const RECIPE_IDS = [
  'bife_temperado',
  'carne_cozida_fina',
  'file_especiarias',
  'salada_frutas',
  'cerveja',
] as const;
export type RecipeId = (typeof RECIPE_IDS)[number];

/** Ingrediente exigido: `quantity` unidades do item, todas da mesma raridade, dentre `rarities`. */
export interface RecipeRequirement {
  itemId: ItemId;
  quantity: number;
  rarities: readonly RarityId[];
}

export interface RecipeDef {
  id: RecipeId;
  name: string;
  /** dish = fila de pratos e seção Pratos do cardápio; drink = fila de bebidas e seção Bebidas. */
  category: 'dish' | 'drink';
  /** Prato (ou bebida) gerado no estoque. */
  dishId: ItemId;
  requirements: readonly RecipeRequirement[];
  /**
   * Raridade do prato: fixa, ou igual à do ingrediente na posição `fromRequirement`
   * (ex.: Filé raro se a Carne for rara; Salada com a raridade da Fruta).
   */
  rarity: { kind: 'fixed'; rarity: RarityId } | { kind: 'fromRequirement'; index: number };
  /** Preço médio recomendado, em ouro, por raridade do prato (calculado pelos ingredientes). */
  recommendedPrice: Partial<Record<RarityId, number>>;
}

/**
 * Preço recomendado numa raridade: soma do valor dos ingredientes × margem da raridade (bebidas
 * usam a margem própria), arredondado para baixo. O ingrediente que não define a raridade entra
 * na mesma raridade do prato, se aceita, ou na mais baixa aceita.
 */
function priceOf(recipe: Omit<RecipeDef, 'recommendedPrice'>, rarity: RarityId): number {
  const { ingredientValue, margin, drinkMargin } = RECIPE_PRICING;
  const cost = recipe.requirements.reduce((sum, req) => {
    const used = req.rarities.includes(rarity) ? rarity : req.rarities[0]!;
    return sum + req.quantity * ingredientValue[used];
  }, 0);
  return Math.floor(cost * (recipe.category === 'drink' ? drinkMargin : margin[rarity]));
}

function priced(recipe: Omit<RecipeDef, 'recommendedPrice'>): RecipeDef {
  const rarities =
    recipe.rarity.kind === 'fixed' ? [recipe.rarity.rarity] : recipe.requirements[recipe.rarity.index]!.rarities;
  return { ...recipe, recommendedPrice: Object.fromEntries(rarities.map((r) => [r, priceOf(recipe, r)])) };
}

const RAW_RECIPES: Record<RecipeId, Omit<RecipeDef, 'recommendedPrice'>> = {
  bife_temperado: {
    id: 'bife_temperado',
    name: 'Bife Temperado',
    category: 'dish',
    dishId: 'bife_temperado',
    requirements: [
      { itemId: 'carne', quantity: 1, rarities: ['comum'] },
      { itemId: 'ervas', quantity: 1, rarities: ['comum'] },
    ],
    rarity: { kind: 'fixed', rarity: 'comum' },
  },
  carne_cozida_fina: {
    id: 'carne_cozida_fina',
    name: 'Carne Cozida Fina',
    category: 'dish',
    dishId: 'carne_cozida_fina',
    requirements: [
      { itemId: 'carne', quantity: 1, rarities: ['incomum'] },
      { itemId: 'ervas_finas', quantity: 1, rarities: ['incomum'] },
    ],
    rarity: { kind: 'fixed', rarity: 'incomum' },
  },
  file_especiarias: {
    id: 'file_especiarias',
    name: 'Filé à Especiarias',
    category: 'dish',
    dishId: 'file_especiarias',
    requirements: [
      { itemId: 'carne', quantity: 1, rarities: ['raro', 'epico'] },
      { itemId: 'especiarias', quantity: 1, rarities: ['raro', 'epico'] },
    ],
    rarity: { kind: 'fromRequirement', index: 0 },
  },
  salada_frutas: {
    id: 'salada_frutas',
    name: 'Salada de Frutas',
    category: 'dish',
    dishId: 'salada_frutas',
    requirements: [{ itemId: 'frutas', quantity: 2, rarities: ['comum', 'incomum'] }],
    rarity: { kind: 'fromRequirement', index: 0 },
  },
  cerveja: {
    id: 'cerveja',
    name: 'Cerveja',
    category: 'drink',
    dishId: 'cerveja',
    requirements: [{ itemId: 'cevada', quantity: 2, rarities: ['comum'] }],
    rarity: { kind: 'fixed', rarity: 'comum' },
  },
};

export const RECIPES = Object.fromEntries(
  Object.entries(RAW_RECIPES).map(([id, recipe]) => [id, priced(recipe)]),
) as Record<RecipeId, RecipeDef>;

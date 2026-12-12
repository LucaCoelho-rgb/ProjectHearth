/**
 * Receitas do Bloco 2. Apenas dados: nenhuma lógica aqui.
 * Cada receita gera 1 prato (item `kind: 'dish'`) no estoque.
 */
import type { ItemId } from './items';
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
  /** Preço médio recomendado, em ouro, por raridade do prato. */
  recommendedPrice: Partial<Record<RarityId, number>>;
}

export const RECIPES: Record<RecipeId, RecipeDef> = {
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
    recommendedPrice: { comum: 6 },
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
    recommendedPrice: { incomum: 12 },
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
    recommendedPrice: { raro: 25, epico: 40 },
  },
  salada_frutas: {
    id: 'salada_frutas',
    name: 'Salada de Frutas',
    category: 'dish',
    dishId: 'salada_frutas',
    requirements: [{ itemId: 'frutas', quantity: 2, rarities: ['comum', 'incomum'] }],
    rarity: { kind: 'fromRequirement', index: 0 },
    recommendedPrice: { comum: 5, incomum: 10 },
  },
  cerveja: {
    id: 'cerveja',
    name: 'Cerveja',
    category: 'drink',
    dishId: 'cerveja',
    requirements: [{ itemId: 'cevada', quantity: 2, rarities: ['comum'] }],
    rarity: { kind: 'fixed', rarity: 'comum' },
    recommendedPrice: { comum: 4 },
  },
};

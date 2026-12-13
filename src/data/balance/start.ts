/** Começo da partida: ouro, receitas, estoque e pausa inicial. Apenas dados. */
import type { InventoryConfig } from '../../core/inventory';
import type { ResourceMap } from '../../core/state';
import type { RecipeId } from '../recipes';

export const STARTING_RESOURCES: ResourceMap = {
  gold: 20,
};

/** O Dia 1 começa pausado para o jogador ler e se preparar. */
export const START_PAUSED = true;

export const INVENTORY: InventoryConfig = {
  slotCount: 20,
  maxStack: 10,
};

/**
 * Receitas conhecidas no início da partida. As outras chegam por marcos de noites
 * sobrevividas (`COMBAT.recipeUnlocks`).
 */
export const STARTING_RECIPES: readonly RecipeId[] = ['bife_temperado'];

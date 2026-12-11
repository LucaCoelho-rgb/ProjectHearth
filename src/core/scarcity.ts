/**
 * Hierarquia de escassez dos ingredientes, calculada a partir do preço dos pratos.
 *
 * Valor de um ingrediente numa raridade = o menor "preço por unidade de ingrediente"
 * entre os pratos que o aceitam nessa raridade (preço recomendado do prato ÷ total de
 * ingredientes da receita). Quanto mais valioso, mais raro de coletar:
 * peso = (1 / valor)^expoente. Com expoente 0 todos ficam iguais; com 1 a chance é
 * inversamente proporcional ao valor. Ingredientes sem prato usam o valor médio.
 *
 * O sorteio da raridade (50/25/15/10) continua antes: a escassez decide qual item sai
 * dentre os que existem na raridade sorteada. Novos ingredientes e receitas entram
 * na hierarquia só pelos dados.
 */
import type { ItemId } from '../data/items';
import type { RarityId } from '../data/rarities';
import type { RecipeDef, RecipeId } from '../data/recipes';
import { dishRarities } from './kitchen';

export interface ScarcityConfig {
  /** 0 = sem hierarquia (chances iguais); 1 = chance inversamente proporcional ao valor. */
  exponent: number;
}

/** Menor preço por unidade entre os pratos que aceitam `itemId` em `rarity`; null se nenhum. */
export function ingredientValue(
  itemId: ItemId,
  rarity: RarityId,
  recipes: Record<RecipeId, RecipeDef>,
): number | null {
  let best: number | null = null;
  for (const recipe of Object.values(recipes)) {
    const units = recipe.requirements.reduce((n, r) => n + r.quantity, 0);
    for (const dishRarity of dishRarities(recipe)) {
      const price = recipe.recommendedPrice[dishRarity];
      if (price === undefined || units <= 0) continue;
      const uses = recipe.requirements.some((req, index) => {
        if (req.itemId !== itemId) return false;
        const accepted =
          recipe.rarity.kind === 'fromRequirement' && recipe.rarity.index === index ? [dishRarity] : req.rarities;
        return accepted.includes(rarity);
      });
      if (uses && (best === null || price / units < best)) best = price / units;
    }
  }
  return best;
}

/** Pesos de sorteio dos candidatos numa raridade (mesma ordem de `candidates`). */
export function scarcityWeights(
  candidates: readonly ItemId[],
  rarity: RarityId,
  recipes: Record<RecipeId, RecipeDef>,
  config: ScarcityConfig,
): number[] {
  const values = candidates.map((id) => ingredientValue(id, rarity, recipes));
  const known = values.filter((v): v is number => v !== null && v > 0);
  const fallback = known.length > 0 ? known.reduce((a, b) => a + b, 0) / known.length : 1;
  return values.map((v) => Math.pow(1 / (v !== null && v > 0 ? v : fallback), config.exponent));
}

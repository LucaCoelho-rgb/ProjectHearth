/** Migração 27 → 28: preço em % do cardápio (`priceFactor`) para ouro por raridade (`prices`). */
import { RECIPES, type RecipeId } from '../../data/recipes';

type OldMenu = ({ recipeId: RecipeId; priceFactor: number } | null)[] | undefined;

export function pricesInGold(data: Record<string, unknown>): Record<string, unknown> {
  const state = data.state as { menu?: OldMenu; drinkMenu?: OldMenu } | undefined;
  return {
    ...data,
    schemaVersion: 28,
    state: { ...state, schemaVersion: 28, menu: convert(state?.menu), drinkMenu: convert(state?.drinkMenu) },
  };
}

/** Vira o valor em ouro que já era cobrado; igual ao recomendado fica "sem escolha". */
function convert(menu: OldMenu): unknown {
  if (!Array.isArray(menu)) return menu;
  return menu.map((entry) => {
    if (!entry) return entry;
    const { priceFactor, ...rest } = entry;
    const recommended = Object.entries(RECIPES[entry.recipeId]?.recommendedPrice ?? {});
    const prices: Record<string, number> = {};
    for (const [rarity, price] of recommended) {
      const charged = Math.max(1, Math.round(price * priceFactor));
      if (charged !== price) prices[rarity] = charged;
    }
    return { ...rest, prices };
  });
}

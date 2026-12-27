/** Ações do cardápio: escolher a receita do slot e ajustar o preço. */
import { reputationLevel } from '../reputation';
import { countItem } from '../inventory';
import { clampPrice, recommendedPrice } from '../tavern';
import type { ActionHandlers } from './types';

export const menuActions = {
  setMenuSlot: (state, action, config) => {
    const { slotIndex, recipeId } = action;
    const section = action.section ?? 'dish';
    const key = section === 'drink' ? 'drinkMenu' : 'menu';
    if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= state[key].length) {
      return { ok: false, error: 'invalid-menu-slot', state };
    }
    const menu = state[key].slice();
    if (recipeId === null) {
      menu[slotIndex] = null;
      return { ok: true, state: { ...state, [key]: menu } };
    }
    if (!state.knownRecipes.includes(recipeId)) return { ok: false, error: 'unknown-recipe', state };
    if (config.recipes[recipeId].category !== section) return { ok: false, error: 'wrong-section', state };
    if (menu.some((e, i) => i !== slotIndex && e?.recipeId === recipeId)) {
      return { ok: false, error: 'already-on-menu', state };
    }
    const current = menu[slotIndex];
    // Só entra no cardápio prato que já está pronto no estoque. Depois de entrar,
    // continua lá mesmo se o estoque zerar (o cliente só não entra por ele).
    if (current?.recipeId !== recipeId && countItem(state.inventory, config.recipes[recipeId].dishId) === 0) {
      return { ok: false, error: 'no-stock', state };
    }
    // Prato novo no slot começa no preço recomendado.
    if (current?.recipeId !== recipeId) menu[slotIndex] = { recipeId, prices: {} };
    return { ok: true, state: { ...state, [key]: menu } };
  },
  setMenuPrice: (state, action, config) => {
    const key = action.section === 'drink' ? 'drinkMenu' : 'menu';
    const entry = state[key][action.slotIndex];
    if (!entry) return { ok: false, error: 'invalid-menu-slot', state };
    const recipe = config.recipes[entry.recipeId];
    if (recipe.recommendedPrice[action.rarity] === undefined || !Number.isFinite(action.price)) {
      return { ok: false, error: 'invalid-price', state };
    }
    const level = reputationLevel(state.reputation.points, config.reputation);
    const recommended = recommendedPrice(recipe, action.rarity, level, config.reputation);
    const menu = state[key].slice();
    const price = clampPrice(action.price, recommended, config.menu);
    const prices = { ...entry.prices, [action.rarity]: price };
    // No recomendado, fica "sem escolha": acompanha se o balanceamento mudar o recomendado.
    if (price === recommended) delete prices[action.rarity];
    menu[action.slotIndex] = { ...entry, prices };
    return { ok: true, state: { ...state, [key]: menu } };
  },
} satisfies Partial<ActionHandlers>;

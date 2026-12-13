/** Ações do cardápio: escolher a receita do slot e ajustar o preço. */
import { countItem } from '../inventory';
import type { SimulationConfig } from '../loop';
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
    menu[slotIndex] = {
      recipeId,
      priceFactor: current?.priceFactor ?? config.menu.priceFactor.default,
    };
    return { ok: true, state: { ...state, [key]: menu } };
  },
  setMenuPrice: (state, action, config) => {
    const key = action.section === 'drink' ? 'drinkMenu' : 'menu';
    const entry = state[key][action.slotIndex];
    if (!entry) return { ok: false, error: 'invalid-menu-slot', state };
    const menu = state[key].slice();
    menu[action.slotIndex] = { ...entry, priceFactor: clampPriceFactor(action.priceFactor, config) };
    return { ok: true, state: { ...state, [key]: menu } };
  },
} satisfies Partial<ActionHandlers>;

/** Limita o fator ao intervalo e arredonda para o passo (ex.: 1.23 → 1.2). */
export function clampPriceFactor(value: number, config: SimulationConfig): number {
  const { min, max, step } = config.menu.priceFactor;
  if (!Number.isFinite(value)) return config.menu.priceFactor.default;
  const snapped = Math.round(value / step) * step;
  return Math.round(Math.min(max, Math.max(min, snapped)) * 100) / 100;
}

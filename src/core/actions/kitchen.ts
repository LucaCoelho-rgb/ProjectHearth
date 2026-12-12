/** Ações da cozinha e do estoque: pedir, cancelar e descartar. */
import { discardFromSlot } from '../inventory';
import { cancelOrder, orderCook, queueOf } from '../kitchen';
import { createSeededRng } from '../rng';
import type { ActionHandlers } from './types';

export const kitchenActions = {
  discardSlot: (state, action) => {
    const inventory = discardFromSlot(state.inventory, action.slotIndex, action.quantity);
    if (!inventory) return { ok: false, error: 'empty-slot', state };
    return { ok: true, state: { ...state, inventory } };
  },
  cook: (state, action, config) => {
    if (!state.knownRecipes.includes(action.recipeId)) return { ok: false, error: 'unknown-recipe', state };
    const rng = createSeededRng(state.rngSeed);
    const result = orderCook(
      state.inventory,
      state.kitchen,
      config.recipes[action.recipeId],
      action.rarity,
      action.times ?? 1,
      config,
      rng.next,
    );
    if (!result.ok) return { ok: false, error: result.error, state };
    return {
      ok: true,
      state: { ...state, inventory: result.inventory, kitchen: result.kitchen, rngSeed: rng.seed() },
    };
  },
  cancelCook: (state, action, config) => {
    const queue = action.queue ?? 'dish';
    if (!queueOf(state.kitchen, queue)[action.index]) return { ok: false, error: 'invalid-order', state };
    const result = cancelOrder(state.inventory, state.kitchen, action.index, config.inventory, queue);
    if (!result) return { ok: false, error: 'inventory-full', state };
    return { ok: true, state: { ...state, inventory: result.inventory, kitchen: result.kitchen } };
  },
} satisfies Partial<ActionHandlers>;

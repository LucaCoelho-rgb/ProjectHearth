/**
 * Ajusta um save já validado aos números atuais do balanceamento (slots, níveis máximos, faixa
 * de preço), para um rebalanceamento não invalidar os saves existentes.
 */
import { INVENTORY, MENU, REPUTATION } from '../../data/balance';
import type { RarityId } from '../../data/rarities';
import { RECIPES } from '../../data/recipes';
import { RELICS, type RelicId } from '../../data/relics';
import { UPGRADES, UPGRADE_IDS } from '../../data/upgrades';
import { relicBonus } from '../relics';
import { levelPrice, reputationLevel } from '../reputation';
import type { GameState } from '../state';
import { clampPrice, type Menu, type MenuEntry } from '../tavern';

/** Completa com slots vazios, ou tira os vazios do fim. O que está ocupado fica, mesmo se passar de `count`. */
function fitSlots<T>(slots: readonly (T | null)[], count: number): (T | null)[] {
  const out = slots.slice();
  while (out.length < count) out.push(null);
  while (out.length > count) {
    const empty = out.lastIndexOf(null);
    if (empty < 0) break;
    out.splice(empty, 1);
  }
  return out;
}

function fitMenu(menu: Menu, count: number, level: number): Menu {
  return fitSlots(menu, count)
    .slice(0, count)
    .map((e) => {
      if (!e) return e;
      const prices: MenuEntry['prices'] = {};
      for (const [r, base] of Object.entries(RECIPES[e.recipeId].recommendedPrice) as [RarityId, number][]) {
        const price = e.prices[r];
        if (price !== undefined) prices[r] = clampPrice(price, levelPrice(base, level, REPUTATION), MENU);
      }
      return { ...e, prices };
    });
}

export function fitToBalance(state: GameState): GameState {
  const upgrades = { ...state.upgrades };
  for (const id of UPGRADE_IDS) upgrades[id] = Math.min(upgrades[id], UPGRADES[id].maxLevel);
  const relics = Object.fromEntries(
    Object.entries(state.meta.relics).map(([id, level]) => [id, Math.min(level, RELICS[id as RelicId].maxLevel)]),
  );
  const level = reputationLevel(state.reputation.points, REPUTATION);
  const slotCount =
    INVENTORY.slotCount + upgrades.despensa * UPGRADES.despensa.perLevel + relicBonus(relics, RELICS, 'inventorySlots');
  return {
    ...state,
    upgrades,
    meta: { ...state.meta, relics },
    inventory: fitSlots(state.inventory, slotCount),
    menu: fitMenu(state.menu, MENU.slots + upgrades.cardapio * UPGRADES.cardapio.perLevel, level),
    drinkMenu: fitMenu(state.drinkMenu, MENU.drinkSlots, level),
  };
}

/** Ações da taverna: upgrades, reparo e Garçons. */
import { waiterCost } from '../service';
import { applyUpgrade, repairAmount, repairCost, upgradeCost } from '../upgrades';
import type { ActionHandlers } from './types';

export const tavernActions = {
  buyUpgrade: (state, action, config) => {
    const def = config.upgrades[action.upgradeId];
    if (!def) return { ok: false, error: 'unknown-upgrade', state };
    if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
    const cost = upgradeCost(def, state.upgrades[def.id], config.tavern);
    if (cost === null) return { ok: false, error: 'max-level', state };
    if (state.resources.gold < cost) return { ok: false, error: 'insufficient-resources', state };
    const paid = { ...state, resources: { ...state.resources, gold: state.resources.gold - cost } };
    return { ok: true, state: applyUpgrade(paid, def.id, config) };
  },
  repairTavern: (state, action, config) => {
    if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
    const fraction = Math.min(1, Math.max(0, action.fraction));
    const amount = repairAmount(state.defense, fraction);
    if (!(amount > 1e-9)) return { ok: false, error: 'nothing-to-repair', state };
    const cost = repairCost(state.defense, amount, config.tavern);
    if (state.resources.gold < cost) return { ok: false, error: 'insufficient-resources', state };
    return {
      ok: true,
      state: {
        ...state,
        resources: { ...state.resources, gold: state.resources.gold - cost },
        defense: { ...state.defense, tavernHp: Math.min(state.defense.tavernMaxHp, state.defense.tavernHp + amount) },
      },
    };
  },
  hireWaiter: (state, _action, config) => {
    const cost = waiterCost(config.staff, state.staff.waiters);
    if (state.resources.gold < cost) return { ok: false, error: 'insufficient-resources', state };
    return {
      ok: true,
      state: {
        ...state,
        resources: { ...state.resources, gold: state.resources.gold - cost },
        staff: { ...state.staff, waiters: state.staff.waiters + 1 },
      },
    };
  },
} satisfies Partial<ActionHandlers>;

/** Seletor da aba Melhorias. */
import { UPGRADE_IDS, type UpgradeId } from '../../data/upgrades';
import type { SimulationConfig } from '../loop';
import type { GameSnapshot } from '../state';
import { upgradeCost } from '../upgrades';

export interface UpgradeView {
  id: UpgradeId;
  name: string;
  text: string;
  level: number;
  maxLevel: number;
  /** Custo do próximo nível (null no máximo). */
  cost: number | null;
  canBuy: boolean;
  blocker: 'max' | 'night' | 'gold' | null;
}

export function selectUpgrades(state: GameSnapshot, config: SimulationConfig): UpgradeView[] {
  return UPGRADE_IDS.map((id) => {
    const def = config.upgrades[id];
    const level = state.upgrades[id];
    const cost = upgradeCost(def, level, config.tavern);
    const blocker =
      cost === null ? 'max' : state.clock.phase !== 'day' ? 'night' : state.resources.gold < cost ? 'gold' : null;
    return {
      id,
      name: def.name,
      text: def.text,
      level,
      maxLevel: def.maxLevel,
      cost,
      canBuy: blocker === null,
      blocker,
    };
  });
}

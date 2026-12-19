/** Tela de Prestígio: saldo, relíquias e o que dá para comprar agora. */
import { RELIC_IDS, type RelicId } from '../../data/relics';
import type { SimulationConfig } from '../loop';
import { runPlayed } from '../meta';
import { nextRelicCost, relicLevel } from '../relics';
import type { GameSnapshot } from '../state';

export interface RelicView {
  id: RelicId;
  name: string;
  /** Efeito de um nível. */
  text: string;
  level: number;
  maxLevel: number;
  /** Custo do próximo nível (null no máximo). */
  nextCost: number | null;
  canBuy: boolean;
}

export interface RelicsView {
  prestigePoints: number;
  /** A compra só vale entre as runs (run atual ainda não jogada). */
  shopOpen: boolean;
  relics: RelicView[];
}

export function selectRelics(state: GameSnapshot, config: Pick<SimulationConfig, 'relics'>): RelicsView {
  const shopOpen = !runPlayed(state) && !state.defense.defeated;
  const points = state.meta.prestigePoints;
  return {
    prestigePoints: points,
    shopOpen,
    relics: RELIC_IDS.map((id) => {
      const def = config.relics[id];
      const level = relicLevel(state.meta.relics, id);
      const nextCost = nextRelicCost(def, level);
      return {
        id,
        name: def.name,
        text: def.text,
        level,
        maxLevel: def.maxLevel,
        nextCost,
        canBuy: shopOpen && nextCost !== null && points >= nextCost,
      };
    }),
  };
}

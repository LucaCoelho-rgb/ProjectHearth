/** Ações da meta-progressão: comprar relíquias com Pontos de Prestígio. */
import { RELIC_IDS } from '../../data/relics';
import { runPlayed } from '../meta';
import { nextRelicCost, relicLevel } from '../relics';
import { createInitialState } from '../state';
import type { ActionHandlers } from './types';

export const metaActions = {
  buyRelic: (state, action, config) => {
    if (!(RELIC_IDS as readonly string[]).includes(action.relicId)) {
      return { ok: false, error: 'unknown-relic', state };
    }
    // Só entre as runs: a run atual ainda não foi jogada (o menu depois da derrota já está numa
    // run nova). Assim a compra vale a partir desta run, que ainda não começou.
    if (runPlayed(state) || state.defense.defeated) return { ok: false, error: 'run-in-progress', state };
    const def = config.relics[action.relicId];
    const level = relicLevel(state.meta.relics, action.relicId);
    const cost = nextRelicCost(def, level);
    if (cost === null) return { ok: false, error: 'max-level', state };
    if (state.meta.prestigePoints < cost) return { ok: false, error: 'insufficient-prestige', state };
    const meta = {
      ...state.meta,
      prestigePoints: state.meta.prestigePoints - cost,
      relics: { ...state.meta.relics, [action.relicId]: level + 1 },
    };
    // A run não jogada recomeça com a mesma semente para já ter o ouro e o estoque das relíquias.
    return { ok: true, state: { ...createInitialState(state.runSeed, meta), isPaused: state.isPaused } };
  },
} satisfies Partial<ActionHandlers>;

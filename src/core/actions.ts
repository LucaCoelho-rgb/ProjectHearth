/**
 * Ações (intenções) que a UI dispara contra o core.
 * Ações puras transformam o GameState; efeitos colaterais (save, import) ficam no engine.
 */
import { GENERATORS } from '../data/balance';
import { getGeneratorCost, type GeneratorConfigMap } from './generators';
import { createInitialState, type GameState, type GeneratorId } from './state';

/** Ações puras sobre o estado. */
export type GameAction =
  | { type: 'buyGenerator'; generatorId: GeneratorId }
  | { type: 'hardReset' };

/** Comandos com efeito colateral, tratados pelo engine (persistência). */
export type EngineCommand =
  | { type: 'saveNow' }
  | { type: 'exportSave' }
  | { type: 'importSave'; payload: string };

export type ActionErrorCode = 'insufficient-resources' | 'unknown-generator';

export type ActionResult =
  | { ok: true; state: GameState }
  | { ok: false; error: ActionErrorCode; state: GameState };

export function applyAction(
  state: GameState,
  action: GameAction,
  generators: GeneratorConfigMap = GENERATORS,
): ActionResult {
  switch (action.type) {
    case 'hardReset':
      return { ok: true, state: createInitialState() };

    case 'buyGenerator': {
      const config = generators[action.generatorId];
      const current = state.generators[action.generatorId];
      if (!config || !current) return { ok: false, error: 'unknown-generator', state };

      const cost = getGeneratorCost(config, current.owned);
      if (state.resources[config.costResource] < cost) {
        return { ok: false, error: 'insufficient-resources', state };
      }

      return {
        ok: true,
        state: {
          ...state,
          resources: {
            ...state.resources,
            [config.costResource]: state.resources[config.costResource] - cost,
          },
          generators: {
            ...state.generators,
            [action.generatorId]: { ...current, owned: current.owned + 1 },
          },
        },
      };
    }
  }
}

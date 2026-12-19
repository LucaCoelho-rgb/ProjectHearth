/**
 * Ações (intenções) que a UI dispara contra o core.
 * Ações puras transformam o GameState; efeitos colaterais (save, import) ficam no engine.
 * Cada arquivo da pasta trata as ações de um assunto; `applyAction` só despacha.
 */
import type { SimulationConfig } from '../loop';
import { relicConfig } from '../relics';
import type { GameState } from '../state';
import { collectionActions } from './collection';
import { debugActions } from './debug';
import { heroActions } from './heroes';
import { kitchenActions } from './kitchen';
import { menuActions } from './menu';
import { metaActions } from './meta';
import { runActions } from './run';
import { tavernActions } from './tavern';
import type { ActionHandler, ActionHandlers, ActionResult, GameAction } from './types';

export * from './types';
export { clampPriceFactor } from './menu';

/** O TypeScript confere que toda ação tem exatamente uma função. */
const HANDLERS: ActionHandlers = {
  ...runActions,
  ...kitchenActions,
  ...menuActions,
  ...heroActions,
  ...tavernActions,
  ...collectionActions,
  ...debugActions,
  ...metaActions,
};

export function applyAction(state: GameState, action: GameAction, baseConfig: SimulationConfig): ActionResult {
  // Derrota: a partida acabou; só recomeçar (nova run ou apagar tudo) e pausar continuam valendo.
  if (
    state.defense.defeated &&
    action.type !== 'hardReset' &&
    action.type !== 'newRun' &&
    action.type !== 'setPaused'
  ) {
    return { ok: false, error: 'defeated', state };
  }
  const handler = HANDLERS[action.type] as ActionHandler<GameAction['type']>;
  return handler(state, action, relicConfig(baseConfig, state.meta.relics));
}

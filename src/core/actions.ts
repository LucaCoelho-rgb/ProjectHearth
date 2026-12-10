/**
 * Ações (intenções) que a UI dispara contra o core.
 * Ações puras transformam o GameState; efeitos colaterais (save, import) ficam no engine.
 */
import type { GameState, GeneratorId } from './state';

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

export function applyAction(state: GameState, action: GameAction): ActionResult {
  void state;
  void action;
  throw new Error('Not implemented: applyAction');
}

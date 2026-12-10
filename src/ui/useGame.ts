/**
 * Hook que assina o engine e expõe snapshot + ações para a UI.
 * A UI nunca calcula dt, custos ou transições de fase.
 */
import type { EngineCommand, EngineCommandResult, GameAction, GameEngine, GameSnapshot } from '../core';

export interface UseGameResult {
  snapshot: GameSnapshot;
  dispatch: (action: GameAction) => void;
  command: (command: EngineCommand) => EngineCommandResult;
}

export function useGame(engine: GameEngine): UseGameResult {
  void engine;
  throw new Error('Not implemented: useGame');
}

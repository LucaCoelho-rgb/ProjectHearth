/**
 * Hook que assina o engine e expõe snapshot + ações para a UI.
 * A UI nunca calcula dt, custos ou transições de fase.
 */
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { EngineCommand, EngineCommandResult, GameAction, GameEngine, GameSnapshot } from '../core';

export interface UseGameResult {
  snapshot: GameSnapshot;
  dispatch: (action: GameAction) => void;
  command: (command: EngineCommand) => EngineCommandResult;
}

export function useGame(engine: GameEngine): UseGameResult {
  const snapshot = useSyncExternalStore(engine.subscribe, engine.getSnapshot);

  useEffect(() => {
    engine.start();
    // Salva ao sair/recarregar a página; `pagehide` cobre mobile/Safari.
    const saveNow = () => void engine.command({ type: 'saveNow' });
    window.addEventListener('beforeunload', saveNow);
    window.addEventListener('pagehide', saveNow);
    return () => {
      window.removeEventListener('beforeunload', saveNow);
      window.removeEventListener('pagehide', saveNow);
      engine.stop(); // stop() também salva
    };
  }, [engine]);

  const dispatch = useCallback((action: GameAction) => engine.dispatch(action), [engine]);
  const command = useCallback((cmd: EngineCommand) => engine.command(cmd), [engine]);

  return { snapshot, dispatch, command };
}

/**
 * Hook que assina o engine e expõe snapshot + ações para a UI.
 * A UI nunca calcula dt, custos ou transições de fase.
 */
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { EngineCommand, EngineCommandResult, GameAction, GameEngine, GameSnapshot, SaveStatus } from '../core';

export interface UseGameResult {
  snapshot: GameSnapshot;
  saveStatus: SaveStatus;
  dispatch: (action: GameAction) => void;
  command: (command: EngineCommand) => EngineCommandResult;
  /** Segura o tempo de jogo por um motivo da UI (ex.: menu aberto). */
  setHold: (reason: string, held: boolean) => void;
  /** Velocidade do tempo de jogo (painel de debug). */
  setSpeed: (multiplier: number) => void;
}

export function useGame(engine: GameEngine): UseGameResult {
  const snapshot = useSyncExternalStore(engine.subscribe, engine.getSnapshot);
  const saveStatus = useSyncExternalStore(engine.subscribe, engine.getSaveStatus);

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
  const setHold = useCallback((reason: string, held: boolean) => engine.setHold(reason, held), [engine]);

  const setSpeed = useCallback((multiplier: number) => engine.setSpeed(multiplier), [engine]);

  return { snapshot, saveStatus, dispatch, command, setHold, setSpeed };
}

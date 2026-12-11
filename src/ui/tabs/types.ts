import type { GameAction, GameSnapshot } from '../../core';

/** O que toda aba recebe: o estado atual e o despacho de ações. Cada aba chama só os seus seletores. */
export interface TabProps {
  snapshot: GameSnapshot;
  dispatch: (action: GameAction) => void;
}

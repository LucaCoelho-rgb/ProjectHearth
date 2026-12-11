/** Menu inicial e aviso de transição de fase. */
import type { GameSnapshot } from '../state';

export interface StartMenuView {
  /** "Continuar" aparece: há uma partida em andamento (já jogada e não perdida). */
  canContinue: boolean;
  /** "Nova partida" pede confirmação porque apagaria uma partida em andamento. */
  confirmNewGame: boolean;
  /** "Nova partida" precisa zerar o estado (partida jogada ou perdida). */
  newGameResets: boolean;
  dayNumber: number;
}

export function selectStartMenu(state: GameSnapshot): StartMenuView {
  const played = state.elapsedSeconds > 0 || state.clock.dayNumber > 1;
  const defeated = state.defense.defeated;
  const canContinue = played && !defeated;
  return {
    canContinue,
    confirmNewGame: canContinue,
    newGameResets: played || defeated,
    dayNumber: state.clock.dayNumber,
  };
}

export interface PhaseTransitionView {
  phase: GameSnapshot['clock']['phase'];
  title: string;
  subtitle: string;
}

/** Texto do aviso que aparece quando a fase atual acabou de começar. */
export function selectPhaseTransition(state: GameSnapshot): PhaseTransitionView {
  const { phase, dayNumber } = state.clock;
  return phase === 'night'
    ? { phase, title: `Noite ${dayNumber}`, subtitle: 'Os inimigos se aproximam' }
    : { phase, title: 'Amanhece', subtitle: `Dia ${dayNumber}` };
}

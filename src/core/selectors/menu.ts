/** Menu inicial e aviso de transição de fase. */
import type { SimulationConfig } from '../loop';
import { runPlayed } from '../meta';
import { prestigeForScore, runScore } from '../score';
import type { GameSnapshot } from '../state';

export interface StartMenuView {
  /** "Continuar" aparece: há uma partida em andamento (já jogada e não perdida). */
  canContinue: boolean;
  /** "Nova partida" pede confirmação porque apagaria uma partida em andamento. */
  confirmNewGame: boolean;
  /** "Nova partida" precisa zerar o estado (partida jogada ou perdida). */
  newGameResets: boolean;
  dayNumber: number;
  /** Saldo de Pontos de Prestígio (fica entre as runs). */
  prestigePoints: number;
  /** PP que a partida atual vira ao começar uma nova (0 se nada foi jogado). */
  pendingPrestige: number;
}

export function selectStartMenu(
  state: GameSnapshot,
  config: Pick<SimulationConfig, 'score' | 'prestige'>,
): StartMenuView {
  const played = state.elapsedSeconds > 0 || state.clock.dayNumber > 1;
  const defeated = state.defense.defeated;
  const canContinue = played && !defeated;
  return {
    canContinue,
    confirmNewGame: canContinue,
    newGameResets: played || defeated,
    dayNumber: state.clock.dayNumber,
    prestigePoints: state.meta.prestigePoints,
    pendingPrestige: runPlayed(state) ? prestigeForScore(runScore(state, config.score), config.prestige) : 0,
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

/** Seletor do relógio (Dia/Noite) e dos botões de pular fase. */
import type { ClockConfig } from '../clock';
import type { GameSnapshot, PhaseId } from '../state';

export interface ClockView {
  phase: PhaseId;
  /** Segundos restantes inteiros, arredondados para cima (30 → 1). */
  secondsRemaining: number;
  /** Fração já decorrida da fase atual, de 0 a 1. */
  progress: number;
  dayNumber: number;
  isPaused: boolean;
  /** Pular para a Noite está disponível. */
  canSkipToNight: boolean;
  /** Pular para o Dia está disponível: é noite e a onda toda foi derrotada. */
  canSkipToDay: boolean;
}

export function selectClock(state: GameSnapshot, config: ClockConfig): ClockView {
  const { phase, phaseRemaining, dayNumber } = state.clock;
  const duration = config.phases[phase].durationSeconds;
  const progress = duration > 0 ? 1 - phaseRemaining / duration : 1;
  return {
    phase,
    secondsRemaining: Math.max(0, Math.ceil(phaseRemaining - 1e-9)),
    progress: Math.min(1, Math.max(0, progress)),
    dayNumber,
    isPaused: state.isPaused,
    canSkipToNight: phase === 'day',
    canSkipToDay: phase === 'night' && waveCleared(state),
  };
}

function waveCleared(state: GameSnapshot): boolean {
  const combat = state.defense.combat;
  return combat !== null && combat.enemies.length === 0 && combat.pending.length === 0;
}

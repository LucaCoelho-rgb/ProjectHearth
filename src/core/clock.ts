/**
 * Relógio Dia/Noite. Puro: recebe estado + dt, devolve novo estado.
 */
import type { ClockState, PhaseId } from './state';

/** Configuração de uma fase. */
export interface PhaseConfig {
  id: PhaseId;
  /** Duração em segundos (Dia 30s, Noite 15s na Fase 1). */
  durationSeconds: number;
  /** Se a produção automática dos geradores roda nesta fase. */
  productionActive: boolean;
}

export type PhaseConfigMap = Record<PhaseId, PhaseConfig>;

/** Configuração do ciclo. */
export interface ClockConfig {
  phases: PhaseConfigMap;
  /** Ordem cíclica das fases. */
  order: readonly PhaseId[];
}

/** Resultado de avançar o relógio por um passo. */
export interface ClockAdvanceResult {
  clock: ClockState;
  /**
   * Segundos de dt efetivamente consumidos dentro da fase atual.
   * Menor que o dt pedido quando o passo cruza a fronteira de fase,
   * para o loop dividir o passo nesse ponto.
   */
  consumedSeconds: number;
  /** A fase mudou neste passo. */
  phaseChanged: boolean;
}

/** Segundos até a próxima fronteira de fase. */
export function secondsUntilPhaseEnd(clock: ClockState): number {
  void clock;
  throw new Error('Not implemented: secondsUntilPhaseEnd');
}

/** Avança o relógio no máximo até a próxima fronteira de fase. */
export function advanceClock(
  clock: ClockState,
  dtSeconds: number,
  config: ClockConfig,
): ClockAdvanceResult {
  void clock;
  void dtSeconds;
  void config;
  throw new Error('Not implemented: advanceClock');
}

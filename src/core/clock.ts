/**
 * Relógio Dia/Noite. Puro: recebe estado + dt, devolve novo estado.
 */
import type { ClockState, PhaseId } from './state';

/** Configuração de uma fase. */
export interface PhaseConfig {
  id: PhaseId;
  /** Duração em segundos (valores em src/data/balance/time.ts). */
  durationSeconds: number;
  /** Informativo: se a fase é de produção (os geradores usam `activePhases`). */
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
  return Math.max(0, clock.phaseRemaining);
}

/** Próxima fase na ordem cíclica. */
export function nextPhase(phase: PhaseId, config: ClockConfig): PhaseId {
  const index = config.order.indexOf(phase);
  const next = config.order[(index + 1) % config.order.length];
  if (next === undefined) throw new Error(`Fase desconhecida no ciclo: ${phase}`);
  return next;
}

/** Avança o relógio no máximo até a próxima fronteira de fase. */
export function advanceClock(clock: ClockState, dtSeconds: number, config: ClockConfig): ClockAdvanceResult {
  const dt = Math.max(0, dtSeconds);
  const remaining = secondsUntilPhaseEnd(clock);

  if (dt < remaining) {
    return {
      clock: { ...clock, phaseRemaining: remaining - dt },
      consumedSeconds: dt,
      phaseChanged: false,
    };
  }

  // O passo alcança (ou passa) a fronteira: consome só até ela e troca de fase.
  const phase = nextPhase(clock.phase, config);
  const startsNewCycle = phase === config.order[0];
  return {
    clock: {
      phase,
      phaseRemaining: config.phases[phase].durationSeconds,
      dayNumber: startsNewCycle ? clock.dayNumber + 1 : clock.dayNumber,
    },
    consumedSeconds: remaining,
    phaseChanged: true,
  };
}

/** Pula direto para o início da Noite. Só vale durante o Dia; senão devolve `null`. */
export function skipToNight(clock: ClockState, config: ClockConfig): ClockState | null {
  if (clock.phase !== 'day') return null;
  return { ...clock, phase: 'night', phaseRemaining: config.phases.night.durationSeconds };
}

/** Pula direto para o amanhecer (próximo Dia). Só vale durante a Noite; senão devolve `null`. */
export function skipToDay(clock: ClockState, config: ClockConfig): ClockState | null {
  if (clock.phase !== 'night') return null;
  return { phase: 'day', phaseRemaining: config.phases.day.durationSeconds, dayNumber: clock.dayNumber + 1 };
}

/**
 * A passagem de `prev` para `next` é uma virada de fase do jogo (Dia → Noite no mesmo
 * dia, ou Noite → Dia seguinte). Reset, import e saves antigos não contam.
 */
export function isPhaseAdvance(prev: ClockState, next: ClockState): boolean {
  if (prev.phase === next.phase) return false;
  return next.phase === 'night' ? next.dayNumber === prev.dayNumber : next.dayNumber === prev.dayNumber + 1;
}

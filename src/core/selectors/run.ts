/** Resumo da partida (tela de derrota). */
import type { SimulationConfig } from '../loop';
import { runScore } from '../score';
import type { GameSnapshot } from '../state';

export interface RunSummaryView {
  nightsSurvived: number;
  enemiesDefeated: number;
  /** Todo o ouro recebido na partida. */
  totalGold: number;
  customersServed: number;
  heroesRecruited: number;
  score: number;
}

/** Resumo da partida e pontuação (pesos em src/data/balance/run.ts). */
export function selectRunSummary(state: GameSnapshot, config: Pick<SimulationConfig, 'score'>): RunSummaryView {
  const nights = state.defense.nightsSurvived;
  const { enemiesDefeated, totalGold, customersServed, heroesRecruited } = state.stats;
  return {
    nightsSurvived: nights,
    enemiesDefeated,
    totalGold,
    customersServed,
    heroesRecruited,
    score: runScore(state, config.score),
  };
}

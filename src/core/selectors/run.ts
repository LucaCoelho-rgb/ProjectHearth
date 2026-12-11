/** Resumo da partida (tela de derrota). */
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

/** Resumo da partida e pontuação = noites × 100 + inimigos × 10 + ouro total ÷ 10. */
export function selectRunSummary(state: GameSnapshot): RunSummaryView {
  const nights = state.defense.nightsSurvived;
  const { enemiesDefeated, totalGold, customersServed, heroesRecruited } = state.stats;
  return {
    nightsSurvived: nights,
    enemiesDefeated,
    totalGold,
    customersServed,
    heroesRecruited,
    score: nights * 100 + enemiesDefeated * 10 + Math.floor(totalGold / 10),
  };
}

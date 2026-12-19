/** Resumo da partida (tela de derrota) e progresso da run (barra de cima). */
import type { SimulationConfig } from '../loop';
import { prestigeForScore, runScore, teamLevels } from '../score';
import type { GameSnapshot } from '../state';

export interface RunSummaryView {
  nightsSurvived: number;
  enemiesDefeated: number;
  bossesDefeated: number;
  /** Níveis somados dos heróis da equipe. */
  teamLevels: number;
  /** Todo o ouro recebido na partida. */
  totalGold: number;
  customersServed: number;
  heroesRecruited: number;
  score: number;
}

/** Resumo da partida e pontuação (pesos em src/data/balance/run.ts). */
export function selectRunSummary(state: GameSnapshot, config: Pick<SimulationConfig, 'score'>): RunSummaryView {
  const nights = state.defense.nightsSurvived;
  const { enemiesDefeated, bossesDefeated, totalGold, customersServed, heroesRecruited } = state.stats;
  return {
    nightsSurvived: nights,
    enemiesDefeated,
    bossesDefeated,
    teamLevels: teamLevels(state),
    totalGold,
    customersServed,
    heroesRecruited,
    score: runScore(state, config.score),
  };
}

export interface RunProgressView {
  /** Pontuação se a run acabasse agora. */
  score: number;
  /** Pontos de Prestígio que essa pontuação daria. */
  prestige: number;
}

/** Indicador discreto: pontuação atual e prestígio estimado. */
export function selectRunProgress(
  state: GameSnapshot,
  config: Pick<SimulationConfig, 'score' | 'prestige'>,
): RunProgressView {
  const score = runScore(state, config.score);
  return { score, prestige: prestigeForScore(score, config.prestige) };
}

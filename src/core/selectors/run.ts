/** Resumo da partida (tela de derrota) e progresso da run (barra de cima). */
import type { SimulationConfig } from '../loop';
import { prestigeForScore, runScore, teamLevels, type PrestigeConfig, type ScoreConfig } from '../score';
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
  /** Pontos de Prestígio que a pontuação vira ao começar a próxima run. */
  prestigeGained: number;
  /** Saldo de prestígio antes de somar esta run. */
  prestigeBalance: number;
  /** Pesos usados nas contas acima, para a tela explicar a fórmula. */
  scoreRules: ScoreConfig;
  prestigeRules: PrestigeConfig;
}

/** Resumo da partida, pontuação e prestígio (pesos em src/data/balance/run.ts). */
export function selectRunSummary(
  state: GameSnapshot,
  config: Pick<SimulationConfig, 'score' | 'prestige'>,
): RunSummaryView {
  const score = runScore(state, config.score);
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
    score,
    prestigeGained: prestigeForScore(score, config.prestige),
    prestigeBalance: state.meta.prestigePoints,
    scoreRules: config.score,
    prestigeRules: config.prestige,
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

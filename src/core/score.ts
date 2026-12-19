/** Pontuação da run e conversão em Pontos de Prestígio. Funções puras. */
import type { GameState } from './state';

/** Pesos da pontuação (valores em src/data/balance/run.ts). */
export interface ScoreConfig {
  perNight: number;
  perEnemy: number;
  /** Ouro total da run dividido por isto (arredondado para baixo). */
  goldDivisor: number;
  /** Extra por chefe derrotado (além do que ele já conta como inimigo). */
  perBoss: number;
  /** Por nível somado dos heróis da equipe no fim da run. */
  perTeamLevel: number;
}

/** Conversão da pontuação em prestígio (valores em src/data/balance/run.ts). */
export interface PrestigeConfig {
  /** PP = ⌊√(pontuação ÷ scoreDivisor)⌋. */
  scoreDivisor: number;
}

type ScoreSource = Pick<GameState, 'defense' | 'stats' | 'heroes'>;

/** Soma dos níveis dos heróis da equipe. */
export function teamLevels(state: Pick<GameState, 'heroes'>): number {
  return state.heroes.team.reduce((sum, h) => sum + h.level, 0);
}

/**
 * Pontuação = noites × perNight + inimigos × perEnemy + ouro total ÷ goldDivisor
 * + chefes × perBoss + níveis da equipe × perTeamLevel.
 */
export function runScore(state: ScoreSource, config: ScoreConfig): number {
  return (
    state.defense.nightsSurvived * config.perNight +
    state.stats.enemiesDefeated * config.perEnemy +
    Math.floor(state.stats.totalGold / config.goldDivisor) +
    state.stats.bossesDefeated * config.perBoss +
    teamLevels(state) * config.perTeamLevel
  );
}

/** Pontos de Prestígio de uma pontuação: ⌊√(pontuação ÷ divisor)⌋ (escalonado). */
export function prestigeForScore(score: number, config: PrestigeConfig): number {
  if (!(score > 0)) return 0;
  return Math.floor(Math.sqrt(score / config.scoreDivisor));
}

/** Run: pontuação e conversão em prestígio. Apenas dados. */
import type { PrestigeConfig, ScoreConfig } from '../../core/score';

/**
 * Pontuação = noites × 100 + inimigos × 10 + ouro total ÷ 10 (Bloco 5 da Fase 2)
 * + chefes × 150 + níveis somados da equipe × 10 (Bloco 3 da Fase 3).
 */
export const SCORE: ScoreConfig = {
  perNight: 100,
  perEnemy: 10,
  goldDivisor: 10,
  perBoss: 150,
  perTeamLevel: 10,
};

/** Pontos de Prestígio = ⌊√(pontuação ÷ 50)⌋ (Bloco 3 da Fase 3). */
export const PRESTIGE: PrestigeConfig = {
  scoreDivisor: 50,
};

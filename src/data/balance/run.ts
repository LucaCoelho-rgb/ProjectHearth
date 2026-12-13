/** Run: pontuação. Apenas dados (conversão em prestígio entra no Bloco 3 da Fase 3). */
import type { ScoreConfig } from '../../core/score';

/** Pontuação = noites × 100 + inimigos × 10 + ouro total ÷ 10 (Bloco 5 da Fase 2). */
export const SCORE: ScoreConfig = {
  perNight: 100,
  perEnemy: 10,
  goldDivisor: 10,
};

/** Pontuação da run (tela de derrota e, no Bloco 3, conversão em prestígio). Funções puras. */
import type { GameState } from './state';

/** Pesos da pontuação (valores em src/data/balance/run.ts). */
export interface ScoreConfig {
  perNight: number;
  perEnemy: number;
  /** Ouro total da run dividido por isto (arredondado para baixo). */
  goldDivisor: number;
}

/** Pontuação = noites × perNight + inimigos × perEnemy + ouro total ÷ goldDivisor. */
export function runScore(state: Pick<GameState, 'defense' | 'stats'>, config: ScoreConfig): number {
  return (
    state.defense.nightsSurvived * config.perNight +
    state.stats.enemiesDefeated * config.perEnemy +
    Math.floor(state.stats.totalGold / config.goldDivisor)
  );
}

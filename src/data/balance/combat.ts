/** Combate noturno. Apenas dados (inimigos em src/data/enemies.ts). */
import type { CombatConfig } from '../../core/combat';

/**
 * Combate noturno (Bloco 4). Ver src/core/combat.ts e src/data/enemies.ts.
 * Noite 1 = 2 Esqueletos; o orçamento cresce 1 por noite; Lich na noite que libera a última
 * receita (7) e depois a cada 5 (12, 17...). A Noite acaba quando a onda inteira cai.
 */
export const COMBAT: CombatConfig = {
  actionSeconds: 2.5,
  armor: 30,
  // Cada golpe, cura, escudo e Regeneração varia ±15% (média igual ao valor base).
  variance: 0.15,
  tavernMaxHp: 400,
  waveBudget: { base: 1, perNight: 1 },
  firstSpawnSeconds: 1,
  spawnIntervalSeconds: 2,
  scalingPerNight: 0.08,
  // Mesma noite que libera a última receita (recipeUnlocks). Antes: chefe nas noites 5, 10, 15.
  firstBossNight: 7,
  bossEvery: 5,
  endNightWhenWaveCleared: true,
  maxEnemies: 8,
  victoryGold: { base: 3, perNight: 2 },
  dropChance: 0.5,
  // Registro da noite inteira (limite só de segurança para o save).
  logSize: 400,
  forms: { urso: { defense: 0.5 }, tigre: { attack: 0.5, speed: 0.2 }, bearBelow: 0.4 },
  // Antes (até a v0.2.8): noites 1, 2 e 5.
  recipeUnlocks: [
    { night: 1, recipeId: 'cerveja' },
    { night: 2, recipeId: 'salada_frutas' },
    { night: 4, recipeId: 'carne_cozida_fina' },
    { night: 7, recipeId: 'file_especiarias' },
  ],
};

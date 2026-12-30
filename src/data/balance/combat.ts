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
  // Noite leve depois do chefe: −25% de orçamento (B2, Luca em 2026-12-26).
  waveBudget: { base: 1, perNight: 1, afterBossCut: 0.25 },
  firstSpawnSeconds: 1,
  spawnIntervalSeconds: 2,
  // Bloco 5 (Luca, 2026-12-24): 2 s até a noite 10, depois −0,05 s por noite até 0,75 s (noite 35).
  spawnIntervalDecay: { fromNight: 10, perNight: 0.05, minSeconds: 0.75 },
  // Bloco 5 (Luca, 2026-12-24): antes o mínimo era 1 de dano por golpe.
  minDamageFraction: 0.1,
  // Bloco 6 (Luca, 2026-12-26): crítico 5% + 0,5% a cada 10 de Agilidade, dano 150% + 1% a cada 10 (atributos ×10).
  crit: { baseChance: 0.05, chancePerAgility: 0.0005, baseDamage: 1.5, damagePerAgility: 0.001 },
  // Bloco 5 (Luca, 2026-12-24): sobreviventes do amanhecer batem na taverna com o ATQ inteiro.
  dawnSurvivorHit: 1,
  // Bloco 5 (Luca, 2026-12-24): positivo cheio na noite 40; negativo some entre as noites 40 e 80.
  enemyPotential: {
    range: 0.45,
    negativeChance: 0.5,
    positiveExponent: 3,
    positiveFullNight: 40,
    negativeFadeStart: 40,
    negativeFadeEnd: 80,
  },
  // 8% até a v0.3.14; 10% no Bloco 5 (Luca, 2026-12-24); 7% até a noite 45 e 12% depois (B2, Luca em 2026-12-26);
  // 18% depois da 45 na conferência final (Luca, 2026-12-30).
  scalingPerNight: 0.07,
  lateScaling: { fromNight: 45, perNight: 0.18 },
  // Mesma noite que libera a última receita (recipeUnlocks). Antes: chefe nas noites 5, 10, 15.
  // Talentos de vilão: 1º, 2º e 3º talento nessas noites; chefes contam aparições desde bossFromNight.
  villainTalents: { nights: [15, 30, 45], bossFromNight: 15 },
  firstBossNight: 7,
  bossEvery: 5,
  endNightWhenWaveCleared: true,
  maxEnemies: 8,
  victoryGold: { base: 3, perNight: 2 },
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

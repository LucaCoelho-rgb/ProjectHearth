/** Chegada e manutenção de heróis. Apenas dados (classes e raridades em src/data/heroes.ts). */
import type { HeroConfig } from '../../core/heroes';

/**
 * Heróis (Bloco 3). Chances de herói a cada 20s de Dia (15s, 35s, 55s), 50% de aparecer.
 * O primeiro é garantido: Druída comum, que gosta de terroso (Bife Temperado) e espera até a noite.
 */
export const HEROES: HeroConfig = {
  firstArrivalSeconds: 15,
  arrivalSeconds: 20,
  arrivalChance: 0.5,
  waitSeconds: 20,
  eatingSeconds: 5,
  // Reduzido de 3 para 1,5 após o playtest (v0.2.9): times saíam quase de uma classe só.
  tagWeightBonus: 1.5,
  teamLimit: 4,
  // Fome: multiplica o ataque final por (1 + isto), depois de todas as fontes (Luca, 2026-12-12).
  hungryAttackPercent: -0.5,
  guaranteed: { classId: 'druida', rarity: 'comum' },
};

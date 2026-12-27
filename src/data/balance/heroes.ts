/** Chegada e manutenção de heróis. Apenas dados (classes e raridades em src/data/heroes.ts). */
import type { HeroConfig, LevelingConfig, PotentialConfig } from '../../core/heroes';

/**
 * Heróis (Bloco 3). Chances de herói a cada 20s de Dia (15s, 35s, 55s), 50% de aparecer.
 * O primeiro é garantido: Druída comum, que gosta de terroso (Bife Temperado) e espera até a noite.
 */
export const HEROES: HeroConfig = {
  relicStatPercent: 0,
  // Luca, 2026-12-26: atributo 100 = ×1 (Luca: atributos ×10 para ficarem inteiros); a DEF cresce com 66% do ganho da Constituição.
  attributes: { reference: 100, defenseShare: 0.66 },
  firstArrivalSeconds: 15,
  arrivalSeconds: 20,
  arrivalChance: 0.5,
  waitSeconds: 20,
  eatingSeconds: 5,
  // 3 (v0.2.3) → 1,5 (v0.2.9, times saíam quase de uma classe só) → 3 de novo (Luca, 2026-12-14):
  // com 1,5 apareciam muitos heróis que ainda não dava para recrutar por falta do prato que eles gostam.
  tagWeightBonus: 3,
  teamLimit: 4,
  // Fome: multiplica o ataque final por (1 + isto), depois de todas as fontes (Luca, 2026-12-12).
  hungryAttackPercent: -0.5,
  guaranteed: { classId: 'druida', rarity: 'comum' },
};

/**
 * Nível dos heróis na run (Fase 3, Bloco 1, aprovado pelo Luca em 2026-12-13; números finais
 * no rebalanceamento do Bloco 6 da Fase 3). XP por inimigo fica em src/data/enemies.ts.
 * Nível L → L+1 custa 20 × L de XP; cada nível acima do 1 dá +8% em Força, Constituição e
 * Agilidade até o nível 20 e +4% depois (Bloco 6, Luca em 2026-12-26).
 */
export const LEVELING: LevelingConfig = {
  xpPerLevel: 20,
  statPercentPerLevel: 0.08,
  fullBonusUntil: 20,
  statPercentAfter: 0.04,
  stats: ['strength', 'constitution', 'agility'],
  xpMultiplier: 1,
};

/**
 * Potencial sorteado por atributo (e velocidade) quando o herói aparece (Fase 3, Bloco 1, aprovado
 * pelo Luca em 2026-12-13). Metade das vezes negativo, uniforme até −45%; na outra metade,
 * positivo = 45% × sorteio³: passa de +20% em ~12% dos stats e de +40% em ~2%.
 */
export const POTENTIAL: PotentialConfig = {
  range: 0.45,
  negativeChance: 0.5,
  positiveExponent: 3,
  negativeRange: 0.45,
};

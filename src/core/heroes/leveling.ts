/**
 * Nível dos heróis na run: XP ganho no combate, subida de nível e o bônus de stats do nível.
 * Os números ficam em src/data/balance/heroes.ts (LEVELING).
 */
import type { HeroStatId } from '../../data/heroes';
import type { StatModifier } from '../stats';
import type { Hero } from './types';

export interface LevelingConfig {
  /** XP para ir do nível L ao L+1 = `xpPerLevel` × L. */
  xpPerLevel: number;
  /** Bônus por nível acima do 1, até `fullBonusUntil`, somado no Σ% dos stats de `stats` (0.08 = +8%). */
  statPercentPerLevel: number;
  /** Último nível que ainda dá o bônus cheio; daí em diante cada nível dá `statPercentAfter`. */
  fullBonusUntil: number;
  statPercentAfter: number;
  /** Stats que recebem o bônus de nível. */
  stats: readonly HeroStatId[];
  /** XP ganho × isto (1 sem relíquias; definido pelo Tomo do Veterano em src/core/relics). */
  xpMultiplier: number;
}

/** Nome da fonte do bônus de nível no detalhamento de stats. */
export const LEVEL_SOURCE = 'nível';

/** XP necessário para sair do nível `level` para o próximo. */
export function xpToNext(level: number, config: LevelingConfig): number {
  return config.xpPerLevel * Math.max(1, level);
}

/** XP que cada herói recebe por `amount` de XP do combate, com o bônus das relíquias. */
export function xpGained(amount: number, config: LevelingConfig): number {
  return Math.round(amount * config.xpMultiplier);
}

/** Soma XP ao herói, subindo quantos níveis o XP pagar (o que sobra fica no nível novo). */
export function gainXp(hero: Hero, amount: number, config: LevelingConfig): Hero {
  if (!(amount > 0)) return hero;
  let { level, xp } = hero;
  xp += xpGained(amount, config);
  for (let need = xpToNext(level, config); xp >= need; need = xpToNext(level, config)) {
    xp -= need;
    level += 1;
  }
  return { ...hero, level, xp };
}

/** Bônus de stats do nível do herói, como modificadores % (fonte "nível"). */
export function levelModifiers(hero: Hero, config: LevelingConfig): StatModifier[] {
  const full = Math.min(hero.level, config.fullBonusUntil) - 1;
  const after = Math.max(0, hero.level - config.fullBonusUntil);
  const percent = config.statPercentPerLevel * full + config.statPercentAfter * after;
  if (percent === 0) return [];
  return config.stats.map((stat) => ({ source: LEVEL_SOURCE, stat, percent }));
}

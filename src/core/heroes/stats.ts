/** Stats dos heróis (e dos inimigos): base + modificadores por fonte. */
import { HERO_STAT_IDS, type HeroStats } from '../../data/heroes';
import type { RarityId } from '../../data/rarities';
import type { Hero, HeroConfig, HeroTables, StatModifier } from './types';

/** Modificadores de raridade de um herói novo. */
export function rarityModifiers(rarity: RarityId, tables: Pick<HeroTables, 'heroRarities'>): StatModifier[] {
  const bonus = tables.heroRarities[rarity].statBonus;
  if (bonus === 0) return [];
  return HERO_STAT_IDS.filter((s) => s !== 'speed').map((stat) => ({ source: 'raridade', stat, percent: bonus }));
}

/** Modificadores temporários do momento (fome). */
export function situationalModifiers(hero: Hero, config: HeroConfig): StatModifier[] {
  return hero.hungry ? [{ source: 'fome', stat: 'attack', percent: config.hungryAttackPercent }] : [];
}

/** Stats finais = (base + soma dos flat) × (1 + soma dos percent), por stat. */
export function computeStats(base: HeroStats, modifiers: readonly StatModifier[]): HeroStats {
  const out = {} as HeroStats;
  for (const stat of HERO_STAT_IDS) {
    let flat = 0;
    let percent = 0;
    for (const m of modifiers) {
      if (m.stat !== stat) continue;
      flat += m.flat ?? 0;
      percent += m.percent ?? 0;
    }
    const value = (base[stat] + flat) * Math.max(0, 1 + percent);
    out[stat] = stat === 'speed' ? Math.round(value * 100) / 100 : Math.round(value);
  }
  return out;
}

export function heroStats(hero: Hero, tables: Pick<HeroTables, 'classes' | 'heroes'>): HeroStats {
  return computeStats(tables.classes[hero.classId].base, [
    ...hero.modifiers,
    ...situationalModifiers(hero, tables.heroes),
  ]);
}

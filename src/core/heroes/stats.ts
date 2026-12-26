/**
 * Stats dos heróis: base da classe → Potencial → raridade → fontes → fome no fim.
 * O cálculo em si está em src/core/stats/. Aqui só se junta o que vale para cada herói.
 */
import { HERO_STAT_IDS, type HeroStatId, type HeroStats } from '../../data/heroes';
import type { RarityId } from '../../data/rarities';
import {
  computeStatsStaged,
  statBreakdown,
  statBreakdowns,
  type StatBreakdown,
  type StatInput,
  type StatModifier,
  type StatPotential,
  type StatRules,
} from '../stats';
import { equipmentModifiers } from '../equipment';
import { talentModifiers } from '../talents';
import { levelModifiers } from './leveling';
import type { Hero, HeroConfig, HeroTables } from './types';

/** Potencial neutro (0 em cada stat que aceita Potencial). */
export function neutralPotential(rules: StatRules): StatPotential {
  return Object.fromEntries(HERO_STAT_IDS.filter((s) => rules[s].potential).map((s) => [s, 0]));
}

/**
 * Bônus de raridade como modificadores % (usado pelos inimigos, que somam raridade e
 * escala da noite no mesmo Σ%). Heróis usam a etapa própria de raridade.
 */
export function rarityModifiers(
  rarity: RarityId,
  tables: Pick<HeroTables, 'heroRarities' | 'statRules'>,
): StatModifier[] {
  const bonus = tables.heroRarities[rarity].statBonus;
  if (bonus === 0) return [];
  return HERO_STAT_IDS.filter((s) => tables.statRules[s].rarity).map((stat) => ({
    source: 'raridade',
    stat,
    percent: bonus,
  }));
}

/** Modificadores do momento. Fome: multiplica o ataque final (−50% = ×0,5). */
export function situationalModifiers(hero: Hero, config: HeroConfig): StatModifier[] {
  return hero.hungry ? [{ source: 'fome', stat: 'attack', multiplier: 1 + config.hungryAttackPercent }] : [];
}

/** Nome da fonte das relíquias no detalhamento de stats. */
export const RELIC_SOURCE = 'relíquias';

/** Estandarte Antigo: +% em Força, Constituição e Agilidade (fonte "relíquias"). */
export function relicModifiers(config: HeroConfig): StatModifier[] {
  const percent = config.relicStatPercent;
  if (!(percent > 0)) return [];
  return (['strength', 'constitution', 'agility'] as const).map((stat) => ({ source: RELIC_SOURCE, stat, percent }));
}

/** Nome da fonte dos atributos no detalhamento de HP, ATQ e DEF. */
export const ATTRIBUTE_SOURCE = 'atributos';

/** Força e Constituição viram multiplicadores de ATQ, HP e DEF (atributo na referência = ×1). */
export function attributeModifiers(strength: number, constitution: number, config: HeroConfig): StatModifier[] {
  const { reference, defenseShare } = config.attributes;
  const con = constitution / reference;
  return [
    { source: ATTRIBUTE_SOURCE, stat: 'attack', multiplier: strength / reference },
    { source: ATTRIBUTE_SOURCE, stat: 'hp', multiplier: con },
    { source: ATTRIBUTE_SOURCE, stat: 'defense', multiplier: 1 + defenseShare * (con - 1) },
  ];
}

/** Entrada do cálculo de um herói (nível, itens, relíquias e atributos entram aqui como fontes). */
export function heroStatInput(hero: Hero, tables: HeroStatTables): StatInput {
  const input = sourcesInput(hero, tables);
  const attr = (s: 'strength' | 'constitution') => statBreakdown(s, input, tables.statRules).final;
  // Atributos antes das outras fontes: entre os multiplicadores, a fome continua no fim.
  return {
    ...input,
    modifiers: [
      ...attributeModifiers(attr('strength'), attr('constitution'), tables.heroes),
      ...(input.modifiers ?? []),
    ],
  };
}

function sourcesInput(hero: Hero, tables: HeroStatTables): StatInput {
  return {
    base: tables.classes[hero.classId].base,
    potential: hero.potential,
    rarityBonus: tables.heroRarities[hero.rarity].statBonus,
    modifiers: [
      ...levelModifiers(hero, tables.leveling),
      ...talentModifiers(hero.talents, tables.talents),
      ...equipmentModifiers(hero.equipment, tables),
      ...relicModifiers(tables.heroes),
      ...(hero.effects ?? []).map(({ nights: _nights, ...mod }) => mod),
      ...situationalModifiers(hero, tables.heroes),
    ],
  };
}

export type HeroStatTables = Pick<
  HeroTables,
  'classes' | 'heroes' | 'heroRarities' | 'statRules' | 'leveling' | 'talents' | 'gear' | 'gearRules'
>;

export function heroStats(hero: Hero, tables: HeroStatTables): HeroStats {
  return computeStatsStaged(heroStatInput(hero, tables), tables.statRules);
}

/** Como cada stat do herói foi calculado, fonte por fonte (para a tela de stats). */
export function heroStatBreakdown(hero: Hero, tables: HeroStatTables): Record<HeroStatId, StatBreakdown> {
  return statBreakdowns(heroStatInput(hero, tables), tables.statRules);
}

/** Amanhecer: cada efeito com prazo perde uma noite; os que chegam a 0 caem. */
export function tickEffects(hero: Hero): Hero {
  if (!hero.effects) return hero;
  const effects = hero.effects.map((e) => ({ ...e, nights: e.nights - 1 })).filter((e) => e.nights > 0);
  if (effects.length > 0) return { ...hero, effects };
  const { effects: _gone, ...rest } = hero;
  return rest;
}

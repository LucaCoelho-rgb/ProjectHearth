/**
 * Cálculo de stats em etapas, igual para todo stat (os de hoje e os que vierem, como
 * Intelecto ou Agilidade, entram só pelos dados em `HERO_STAT_RULES`):
 *
 * 1. Potencial: base × (1 + potencial), se a regra do stat aceita Potencial.
 * 2. Raridade: × (1 + bônus da raridade), se a regra do stat aceita raridade.
 * 3. Fontes: (valor + Σ fixos) × (1 + Σ %), com nível, itens, relíquias e buffs.
 * 4. Multiplicadores finais (ex.: fome = ×0,5 no ataque), um depois do outro.
 *
 * O resultado é arredondado no fim, com as casas decimais da regra do stat.
 */
import { HERO_STAT_IDS, type HeroStatId, type HeroStatRule, type HeroStats } from '../../data/heroes';
import type { StatBreakdown, StatInput, StatLine, StatModifier } from './types';

export type StatRules = Record<HeroStatId, HeroStatRule>;

/** Detalha um stat etapa por etapa. */
export function statBreakdown(stat: HeroStatId, input: StatInput, rules: StatRules): StatBreakdown {
  const rule = rules[stat];
  const base = input.base[stat];
  const potential = rule.potential ? (input.potential?.[stat] ?? 0) : 0;
  const afterPotential = base * (1 + potential);
  const rarity = rule.rarity ? (input.rarityBonus ?? 0) : 0;
  const afterRarity = afterPotential * (1 + rarity);

  const flat: StatLine[] = [];
  const percent: StatLine[] = [];
  const multipliers: StatLine[] = [];
  for (const m of input.modifiers ?? []) {
    if (m.stat !== stat) continue;
    if (m.flat !== undefined && m.flat !== 0) flat.push({ source: m.source, value: m.flat });
    if (m.percent !== undefined && m.percent !== 0) percent.push({ source: m.source, value: m.percent });
    if (m.multiplier !== undefined && m.multiplier !== 1) multipliers.push({ source: m.source, value: m.multiplier });
  }
  let value = (afterRarity + sum(flat)) * Math.max(0, 1 + sum(percent));
  for (const m of multipliers) value *= Math.max(0, m.value);

  return {
    stat,
    base,
    potential,
    afterPotential,
    rarity,
    afterRarity,
    flat,
    percent,
    multipliers,
    final: roundTo(value, rule.decimals),
  };
}

/** Detalhamento de todos os stats. */
export function statBreakdowns(input: StatInput, rules: StatRules): Record<HeroStatId, StatBreakdown> {
  return Object.fromEntries(HERO_STAT_IDS.map((s) => [s, statBreakdown(s, input, rules)])) as Record<
    HeroStatId,
    StatBreakdown
  >;
}

/** Stats finais (todas as etapas). */
export function computeStatsStaged(input: StatInput, rules: StatRules): HeroStats {
  return Object.fromEntries(HERO_STAT_IDS.map((s) => [s, statBreakdown(s, input, rules).final])) as HeroStats;
}

/** Stats finais só com modificadores: (base + Σ fixos) × (1 + Σ %) × multiplicadores. */
export function computeStats(base: HeroStats, modifiers: readonly StatModifier[], rules: StatRules): HeroStats {
  return computeStatsStaged({ base, modifiers }, rules);
}

const sum = (lines: readonly StatLine[]) => lines.reduce((n, l) => n + l.value, 0);

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

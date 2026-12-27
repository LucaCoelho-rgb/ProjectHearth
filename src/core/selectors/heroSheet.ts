/**
 * Ficha de stats do herói: de onde vem cada ponto de cada stat, fonte por fonte.
 * As linhas seguem a ordem do cálculo (src/core/stats/compute.ts): base → Potencial →
 * raridade → nível, talentos, itens, relíquias e efeitos (Σ fixos e Σ%) → atributos (× em HP, ATQ e DEF)
 * → multiplicadores finais (fome).
 */
import { equipmentCrit } from '../equipment';
import { critStats } from '../combat';
import { HERO_STAT_IDS, HERO_STAT_NAMES, type HeroStatId } from '../../data/heroes';
import type { RarityId } from '../../data/rarities';
import { ATTRIBUTE_SOURCE, heroStatBreakdown, LEVEL_SOURCE, potentialScore, type Hero } from '../heroes';
import type { SimulationConfig } from '../loop';
import type { GameSnapshot } from '../state';
import type { StatBreakdown, StatLine } from '../stats';
import { TALENT_SOURCE } from '../talents';

/** Grupos de fonte da ficha, na ordem do cálculo. */
export const STAT_SHEET_SOURCES = [
  'base',
  'potencial',
  'raridade',
  'nivel',
  'talentos',
  'itens',
  'reliquias',
  'atributos',
  'efeitos',
] as const;
export type StatSheetSource = (typeof STAT_SHEET_SOURCES)[number];

const SOURCE_NAMES: Record<StatSheetSource, string> = {
  base: 'Base da classe',
  potencial: 'Potencial',
  raridade: 'Raridade',
  nivel: 'Nível',
  talentos: 'Talentos',
  itens: 'Itens equipados',
  reliquias: 'Relíquias',
  atributos: 'Atributos',
  efeitos: 'Fome e efeitos',
};

export interface StatSheetLine {
  source: StatSheetSource;
  name: string;
  /** Pontos que a fonte soma (ou tira) do stat; null = não vale para este stat (ex.: velocidade). */
  amount: number | null;
  /** Percentual da fonte, quando ela é um % (Potencial, raridade, nível, fome). */
  percent: number | null;
}

export interface StatSheetRow {
  stat: HeroStatId;
  name: string;
  final: number;
  /** Casas decimais do stat (velocidade usa 2). */
  decimals: number;
  lines: StatSheetLine[];
}

export interface HeroSheetView {
  id: number;
  name: string;
  classId: Hero['classId'];
  className: string;
  rarity: RarityId;
  rarityName: string;
  level: number;
  potentialScore: number;
  hungry: boolean;
  /** Quanto a fome tira do ataque final (−0,5 = metade). */
  hungryAttackPercent: number;
  /** Chance (0 a 1) e multiplicador do dano de crítico, pela Agilidade final. */
  crit: { chance: number; damage: number };
  rows: StatSheetRow[];
}

function groupOf(source: string): StatSheetSource {
  if (source === LEVEL_SOURCE) return 'nivel';
  if (source === TALENT_SOURCE) return 'talentos';
  if (source === ATTRIBUTE_SOURCE) return 'atributos';
  if (source.startsWith('equip')) return 'itens';
  if (source.startsWith('relíquia') || source.startsWith('reliquia')) return 'reliquias';
  return 'efeitos';
}

/** Pontos de cada fonte, somando até o valor final (antes do arredondamento). */
function sheetLines(b: StatBreakdown, rules: SimulationConfig['statRules'][HeroStatId]): StatSheetLine[] {
  const amounts = new Map<StatSheetSource, number>();
  const percents = new Map<StatSheetSource, number>();
  const add = (map: Map<StatSheetSource, number>, key: StatSheetSource, v: number) =>
    map.set(key, (map.get(key) ?? 0) + v);

  for (const l of b.flat) add(amounts, groupOf(l.source), l.value);
  // Cada % do Σ% vale sobre (valor depois da raridade + Σ fixos).
  const afterFlat = b.afterRarity + sum(b.flat);
  for (const l of b.percent) {
    add(amounts, groupOf(l.source), afterFlat * l.value);
    add(percents, groupOf(l.source), l.value);
  }
  // Multiplicadores finais: cada um tira (ou soma) sobre o valor que chegou até ele.
  let value = afterFlat * Math.max(0, 1 + sum(b.percent));
  for (const l of b.multipliers) {
    const next = value * Math.max(0, l.value);
    add(amounts, groupOf(l.source), next - value);
    add(percents, groupOf(l.source), l.value - 1);
    value = next;
  }

  return STAT_SHEET_SOURCES.map((source) => {
    const line = (amount: number | null, percent: number | null): StatSheetLine => ({
      source,
      name: SOURCE_NAMES[source],
      amount,
      percent,
    });
    if (source === 'base') return line(b.base, null);
    if (source === 'potencial')
      return rules.potential ? line(b.afterPotential - b.base, b.potential) : line(null, null);
    if (source === 'raridade')
      return rules.rarity ? line(b.afterRarity - b.afterPotential, b.rarity) : line(null, null);
    return line(amounts.get(source) ?? 0, percents.get(source) ?? null);
  });
}

function sheet(hero: Hero, config: SimulationConfig): HeroSheetView {
  const breakdown = heroStatBreakdown(hero, config);
  return {
    id: hero.id,
    name: hero.name,
    classId: hero.classId,
    className: config.classes[hero.classId].names[hero.gender],
    rarity: hero.rarity,
    rarityName: config.rarities[hero.rarity].name,
    level: hero.level,
    potentialScore: Math.round(potentialScore(hero.potential, config.statRules, config.potential) * 100),
    hungry: hero.hungry,
    hungryAttackPercent: config.heroes.hungryAttackPercent,
    crit: (({ critChance, critDamage }) => ({ chance: critChance, damage: critDamage }))(
      critStats(breakdown.agility.final, config.combat.crit, equipmentCrit(hero.equipment, config)),
    ),
    rows: HERO_STAT_IDS.map((stat) => ({
      stat,
      name: HERO_STAT_NAMES[stat],
      final: breakdown[stat].final,
      decimals: config.statRules[stat].decimals,
      lines: sheetLines(breakdown[stat], config.statRules[stat]),
    })),
  };
}

/** Ficha de um herói da equipe ou visitante; null se ele não estiver mais na taverna. */
export function selectHeroSheet(state: GameSnapshot, config: SimulationConfig, heroId: number): HeroSheetView | null {
  const hero =
    state.heroes.team.find((h) => h.id === heroId) ?? state.heroes.visitors.find((v) => v.hero.id === heroId)?.hero;
  return hero ? sheet(hero, config) : null;
}

const sum = (lines: readonly StatLine[]) => lines.reduce((n, l) => n + l.value, 0);

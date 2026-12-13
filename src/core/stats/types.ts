/** Tipos do cálculo de stats (heróis e inimigos). */
import type { HeroStatId } from '../../data/heroes';

/**
 * Ajuste de stat vindo de uma fonte (fome, nível, equipamento, relíquia, escala da noite...).
 * Potencial e raridade do herói não são modificadores: têm etapas próprias (ver `compute.ts`).
 */
export interface StatModifier {
  /** De onde vem (ex.: "fome", "noite", futuramente "nível", "equip:espada", "relíquia:x"). */
  source: string;
  stat: HeroStatId;
  /** Soma ao valor depois de Potencial e raridade. */
  flat?: number | undefined;
  /** Fração somada ao multiplicador (0.15 = +15%; -0.25 = −25%). */
  percent?: number | undefined;
  /** Fator aplicado no fim, depois de tudo (0.5 = metade do valor final). */
  multiplier?: number | undefined;
}

/** Potencial de um herói por stat, em fração da base (0.25 = +25%; 0 = neutro). */
export type StatPotential = Partial<Record<HeroStatId, number>>;

/** Uma contribuição de uma fonte, para mostrar na tela de stats. */
export interface StatLine {
  source: string;
  value: number;
}

/** Como um stat foi calculado, etapa por etapa (valores sem arredondar, exceto `final`). */
export interface StatBreakdown {
  stat: HeroStatId;
  /** Base da classe (ou do inimigo). */
  base: number;
  /** Potencial aplicado (fração) e o valor depois dele. */
  potential: number;
  afterPotential: number;
  /** Bônus da raridade (fração) e o valor depois dele. */
  rarity: number;
  afterRarity: number;
  flat: StatLine[];
  percent: StatLine[];
  multipliers: StatLine[];
  /** Valor final, arredondado conforme a regra do stat. */
  final: number;
}

/** Entrada do cálculo em etapas. */
export interface StatInput {
  base: Record<HeroStatId, number>;
  potential?: StatPotential | undefined;
  /** Bônus da raridade (fração), aplicado só nos stats cuja regra pede. */
  rarityBonus?: number | undefined;
  modifiers?: readonly StatModifier[] | undefined;
}

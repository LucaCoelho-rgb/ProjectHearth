/**
 * Potencial (estilo IV): sorteado no nascimento do herói, por stat, e fixo durante a run.
 * Os números ficam em src/data/balance/heroes.ts (POTENTIAL).
 *
 * Sorteio por stat: com `negativeChance`, sai negativo e uniforme entre −negativeRange e 0;
 * senão, sai positivo = range × sorteio^positiveExponent (o topo fica raro).
 */
import { HERO_STAT_IDS } from '../../data/heroes';
import type { Rng } from '../rng';
import type { StatPotential, StatRules } from '../stats';

export interface PotentialConfig {
  /** Faixa do Potencial: de −range a +range (0.45 = ±45% da base). */
  range: number;
  /** Chance de o Potencial de um stat sair negativo. */
  negativeChance: number;
  /** Expoente do lado positivo: quanto maior, mais raro chegar perto do teto. */
  positiveExponent: number;
  /** Fundo do lado negativo (0.45 = até −45%). Igual a `range` sem relíquias; o Sangue Nobre encolhe. */
  negativeRange: number;
}

/** Sorteia o Potencial de um stat. */
export function rollStatPotential(rng: Rng, config: PotentialConfig): number {
  if (rng() < config.negativeChance) return -config.negativeRange * rng();
  return config.range * rng() ** config.positiveExponent;
}

/** Sorteia o Potencial de todos os stats cuja regra aceita Potencial. */
export function rollPotential(rng: Rng, rules: StatRules, config: PotentialConfig): StatPotential {
  return Object.fromEntries(
    HERO_STAT_IDS.filter((s) => rules[s].potential).map((s) => [
      s,
      rollStatPotential(rng, config) * (rules[s].potentialScale ?? 1),
    ]),
  );
}

/**
 * Nota consolidada, de 0 a 1: média do Potencial dos stats, onde 0 = −range em tudo,
 * 0,5 = neutro e 1 = +range em tudo.
 */
export function potentialScore(
  potential: StatPotential,
  rules: StatRules,
  config: Pick<PotentialConfig, 'range'>,
): number {
  const stats = HERO_STAT_IDS.filter((s) => rules[s].potential);
  if (stats.length === 0 || config.range <= 0) return 0.5;
  // Cada stat pesa pela própria faixa (a velocidade vai a ±15%, não ±45%).
  const mean = stats.reduce((n, s) => n + (potential[s] ?? 0) / (rules[s].potentialScale ?? 1), 0) / stats.length;
  return Math.min(1, Math.max(0, (mean + config.range) / (2 * config.range)));
}

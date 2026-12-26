import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import {
  createHeroes,
  heroStats,
  makeHero,
  makeRecruitableHero,
  potentialScore,
  rollHeroArrival,
  rollStatPotential,
} from './heroes';
import { createSeededRng } from './rng';
import { fixedRng } from './test-utils';

const P = SIMULATION.potential;
const R = SIMULATION.statRules;
/** RNG que devolve os valores dados, em ordem. */
const seq = (...values: number[]) => {
  let i = 0;
  return () => values[i++ % values.length]!;
};

describe('sorteio do Potencial', () => {
  it('lado negativo é uniforme até −45%; lado positivo é 45% × sorteio³', () => {
    expect(rollStatPotential(seq(0.2, 0.5), P)).toBeCloseTo(-0.225);
    expect(rollStatPotential(seq(0.7, 0.5), P)).toBeCloseTo(0.45 * 0.125);
    expect(rollStatPotential(seq(0.7, 0.999999), P)).toBeCloseTo(0.45);
  });

  it('fica na faixa e o topo é raro', () => {
    const rng = createSeededRng(42).next;
    const values = Array.from({ length: 20000 }, () => rollStatPotential(rng, P));
    expect(Math.min(...values)).toBeGreaterThanOrEqual(-0.45);
    expect(Math.max(...values)).toBeLessThanOrEqual(0.45);
    const share = (t: number) => values.filter((v) => v >= t).length / values.length;
    expect(share(0)).toBeCloseTo(0.5, 1);
    expect(share(0.2)).toBeGreaterThan(0.09);
    expect(share(0.2)).toBeLessThan(0.15);
    expect(share(0.4)).toBeLessThan(0.03);
  });

  it('os atributos e a velocidade sorteiam (HP, ATQ e DEF não); a velocidade fica em ±15%', () => {
    const hero = makeRecruitableHero(1, 'paladino', 'comum', createSeededRng(1).next, SIMULATION);
    expect(Object.keys(hero.potential).sort()).toEqual(['agility', 'constitution', 'speed', 'strength']);
    const top = makeRecruitableHero(1, 'paladino', 'comum', fixedRng(0.9, 0.999999), SIMULATION);
    expect(top.potential.speed).toBeCloseTo(0.15, 3);
    expect(top.potential.constitution).toBeCloseTo(0.45, 3);
  });

  it('heróis criados sem sorteio (testes, saves antigos) ficam neutros', () => {
    expect(makeHero(1, 'barbaro', 'comum', fixedRng(0.1), SIMULATION).potential).toEqual({
      speed: 0,
      strength: 0,
      constitution: 0,
      agility: 0,
    });
  });

  it('o herói garantido do Dia 1 também sorteia', () => {
    const heroes = rollHeroArrival(createHeroes(SIMULATION.heroes), [], [], 60, SIMULATION, seq(0.1, 0.2, 0.9, 0.5));
    const p = heroes.visitors[0]!.hero.potential;
    expect(Object.values(p).some((v) => v !== 0)).toBe(true);
  });
});

describe('nota do Potencial', () => {
  it('50% = neutro, 0% = o pior em tudo, 100% = o melhor em tudo (velocidade pesa pela faixa de ±15%)', () => {
    const all = (v: number) => ({ strength: v, constitution: v, agility: v, speed: v / 3 });
    expect(potentialScore(all(0), R, P)).toBe(0.5);
    expect(potentialScore(all(-0.45), R, P)).toBeCloseTo(0);
    expect(potentialScore(all(0.45), R, P)).toBeCloseTo(1);
    expect(potentialScore({ strength: 0.45, agility: 0, constitution: -0.45 }, R, P)).toBe(0.5);
    expect(potentialScore({}, R, P)).toBe(0.5);
  });

  it('o Potencial entra antes da raridade no cálculo', () => {
    // Paladino raro (+30%): Constituição 100 × (1 + 0,2) × 1,3 = 156 → HP 130 × 1,56 = 202,8 → 203.
    const hero = { ...makeHero(1, 'paladino', 'raro', fixedRng(0.1), SIMULATION), potential: { constitution: 0.2 } };
    expect(heroStats(hero, SIMULATION).constitution).toBe(156);
    expect(heroStats(hero, SIMULATION).hp).toBe(203);
  });
});

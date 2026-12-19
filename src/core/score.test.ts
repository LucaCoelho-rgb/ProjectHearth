import { describe, expect, it } from 'vitest';
import { PRESTIGE, SCORE } from '../data/balance';
import { SIMULATION } from '../data/simulation';
import { makeHero } from './heroes';
import { prestigeForScore, runScore, teamLevels } from './score';
import { selectRunProgress } from './selectors';
import { createInitialState } from './state';
import { fixedRng } from './test-utils';

function stateWith(levels: number[]) {
  const s = createInitialState(3);
  s.heroes.team = levels.map((level, i) => ({
    ...makeHero(i + 1, 'barbaro', 'comum', fixedRng(0.1), SIMULATION),
    level,
  }));
  s.defense.nightsSurvived = 10;
  s.stats = { ...s.stats, enemiesDefeated: 50, bossesDefeated: 2, totalGold: 1234 };
  return s;
}

describe('pontuação da run', () => {
  it('noites×100 + inimigos×10 + ouro÷10 + chefes×150 + níveis da equipe×10', () => {
    const s = stateWith([5, 3, 1]);
    expect(teamLevels(s)).toBe(9);
    expect(runScore(s, SCORE)).toBe(1000 + 500 + 123 + 300 + 90);
  });

  it('run vazia vale 0 (equipe vazia não soma níveis)', () => {
    expect(runScore(createInitialState(), SCORE)).toBe(0);
  });
});

describe('prestígio', () => {
  it('PP = ⌊√(pontuação ÷ 50)⌋', () => {
    expect(prestigeForScore(0, PRESTIGE)).toBe(0);
    expect(prestigeForScore(49, PRESTIGE)).toBe(0);
    expect(prestigeForScore(50, PRESTIGE)).toBe(1);
    expect(prestigeForScore(370, PRESTIGE)).toBe(2);
    expect(prestigeForScore(2700, PRESTIGE)).toBe(7);
    expect(prestigeForScore(17000, PRESTIGE)).toBe(18);
  });

  it('o indicador mostra a pontuação atual e o prestígio estimado', () => {
    const s = stateWith([5, 3, 1]);
    const score = 1000 + 500 + 123 + 300 + 90;
    expect(selectRunProgress(s, SIMULATION)).toEqual({ score, prestige: prestigeForScore(score, PRESTIGE) });
  });
});

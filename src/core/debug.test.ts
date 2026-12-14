import { describe, expect, it } from 'vitest';
import { RECIPES } from '../data/recipes';
import { SIMULATION } from '../data/simulation';
import { applyAction } from './actions';
import { rollWave } from './combat/wave';
import { createSeededRng } from './rng';
import { bugReportText, selectDebug, selectHeroes } from './selectors';
import { createInitialState } from './state';

describe('ferramentas de teste (debug)', () => {
  it('a run guarda a semente com que começou', () => {
    const s = createInitialState(777);
    expect(s.runSeed).toBe(777);
    expect(selectDebug(s, SIMULATION).runSeed).toBe(777);
  });

  it('+ouro soma no ouro e no total da partida', () => {
    const s = createInitialState();
    const r = applyAction(s, { type: 'debugAddGold', amount: 100 }, SIMULATION);
    expect(r.ok && r.state.resources.gold).toBe(s.resources.gold + 100);
    expect(r.state.stats.totalGold).toBe(s.stats.totalGold + 100);
  });

  it('liberar receitas aprende todas', () => {
    const r = applyAction(createInitialState(), { type: 'debugUnlockRecipes' }, SIMULATION);
    expect(new Set(r.state.knownRecipes)).toEqual(new Set(Object.keys(RECIPES)));
    expect(selectDebug(r.state, SIMULATION).missingRecipes).toBe(0);
  });

  it('pular para a noite N: Dia N, noites anteriores vencidas, receitas e onda da noite N', () => {
    const r = applyAction(createInitialState(), { type: 'debugJumpToNight', night: 5 }, SIMULATION);
    if (!r.ok) throw new Error(r.error);
    expect(r.ok).toBe(true);
    expect(r.state.clock).toMatchObject({ phase: 'day', dayNumber: 5 });
    expect(r.state.defense.nightsSurvived).toBe(4);
    const expected = SIMULATION.combat.recipeUnlocks.filter((u) => u.night <= 4).map((u) => u.recipeId);
    for (const id of expected) expect(r.state.knownRecipes).toContain(id);
    const s = createInitialState();
    expect(r.state.defense.nextWave).toEqual(rollWave(5, SIMULATION, createSeededRng(s.rngSeed).next));
  });

  it('pular para a noite só de Dia e para a frente', () => {
    const s = createInitialState();
    expect(applyAction(s, { type: 'debugJumpToNight', night: 1 }, SIMULATION).ok).toBe(false);
    const night = applyAction(s, { type: 'skipToNight' }, SIMULATION).state;
    expect(applyAction(night, { type: 'debugJumpToNight', night: 5 }, SIMULATION).ok).toBe(false);
  });

  it('relatório traz versão, semente, momento e save', () => {
    const text = bugReportText(createInitialState(42), SIMULATION, { version: '9.9.9', savedAt: 'agora', save: 'ABC' });
    expect(text).toContain('v9.9.9');
    expect(text).toContain('Semente da run: 42');
    expect(text).toContain('Dia 1');
    expect(text).toContain('Save: ABC');
  });

  it('Balcão: cada classe mostra os pratos de que gosta (conhecido? no cardápio?)', () => {
    const s = createInitialState(); // só o Bife (terroso) conhecido
    const odds = selectHeroes(s, SIMULATION).classOdds;
    const druida = odds.find((o) => o.className === 'Druída')!;
    expect(druida.likedDishes).toEqual([{ name: 'Bife Temperado', known: true, onMenu: false }]);
    const withMenu = {
      ...s,
      menu: s.menu.map((e, i) => (i === 0 ? { recipeId: 'bife_temperado' as const, priceFactor: 1 } : e)),
    };
    const after = selectHeroes(withMenu, SIMULATION).classOdds.find((o) => o.className === 'Druída')!;
    expect(after.likedDishes[0]!.onMenu).toBe(true);
    const sacerdote = odds.find((o) => o.className === 'Sacerdote')!;
    expect(sacerdote.likedDishes.every((d) => !d.known)).toBe(true);
  });
});

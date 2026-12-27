import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import { RECIPES } from '../data/recipes';
import { endCombat, startCombat } from './combat';
import { addItem } from './inventory';
import { onPhaseStart } from './phases';
import { selectMenu } from './selectors';
import {
  createReputation,
  demandFor,
  levelPrice,
  pointsForLevel,
  recordSales,
  recordTavernHits,
  reputationLevel,
} from './reputation';
import { createInitialState } from './state';
import { fixedRng } from './test-utils';

const R = SIMULATION.reputation;

describe('reputação em níveis', () => {
  it('L → L+1 custa 5 × (L + 1): 275 pontos até o nível 10, que é o teto', () => {
    expect([1, 2, 10].map((l) => pointsForLevel(l, R))).toEqual([5, 15, 275]);
    expect([0, 4, 5, 14, 15, 274, 275, 9999].map((p) => reputationLevel(p, R))).toEqual([0, 0, 1, 1, 2, 9, 10, 10]);
  });

  it('venda soma 1 e conta na demanda do dia; golpe direto tira 2; fica entre 0 e o teto', () => {
    let rep = recordSales(createReputation(), ['bife_temperado', 'cerveja', 'bife_temperado'], R);
    expect(rep).toEqual({ sales: 3, points: 3, salesToday: { bife_temperado: 2, cerveja: 1 } });
    expect(recordTavernHits(rep, 1, R).points).toBe(1);
    expect(recordTavernHits(rep, 5, R).points).toBe(0);
    // Teto: 275 do nível 10 + 50 de folga.
    rep = { ...rep, points: 324 };
    expect(recordSales(rep, ['cerveja', 'cerveja'], R).points).toBe(325);
    expect(reputationLevel(recordTavernHits({ ...rep, points: 325 }, 1, R).points, R)).toBe(10);
  });

  it('demanda ×0,97 por venda do prato no dia; volta a 100% no amanhecer', () => {
    const rep = recordSales(createReputation(), Array(5).fill('bife_temperado'), R);
    expect(demandFor(rep, 'bife_temperado', R)).toBeCloseTo(0.97 ** 5);
    expect(demandFor(rep, 'cerveja', R)).toBe(1);
    const s = { ...createInitialState(1), reputation: rep };
    s.defense = { ...s.defense, nextWave: [] }; // sem inimigos: ninguém bate na taverna no amanhecer
    const night = startCombat(s, SIMULATION);
    const day = onPhaseStart(night, 'day', SIMULATION, fixedRng(0.5));
    expect(day.reputation.salesToday).toEqual({});
    expect(day.reputation.points).toBe(5);
  });

  it('cada nível sobe 2% o preço recomendado, em ouro inteiro', () => {
    expect(levelPrice(25, 10, R)).toBe(30);
    expect(levelPrice(6, 4, R)).toBe(6);
    expect(levelPrice(6, 5, R)).toBe(7);
  });

  it('no amanhecer, cada sobrevivente que bate na taverna tira 2 pontos', () => {
    const s = createInitialState(1);
    s.reputation = { ...s.reputation, points: 20 };
    const night = startCombat(s, SIMULATION);
    const c = {
      ...night.defense.combat!,
      pending: [{ enemyId: 'esqueleto' as const, rarity: 'comum' as const, in: 5 }],
    };
    const dawn = endCombat({ ...night, defense: { ...night.defense, combat: c } }, SIMULATION, fixedRng(0.5));
    expect(dawn.reputation.points).toBe(18);
  });
});

describe('efeitos no cardápio', () => {
  it('nível 10: recomendado +20% e chance base 90%; a demanda do dia multiplica a chance', () => {
    const s = createInitialState(1);
    s.inventory = addItem(s.inventory, 'bife_temperado', 'comum', 3, SIMULATION.inventory).inventory;
    s.menu = [{ recipeId: 'bife_temperado', prices: {} }, null];
    s.reputation = { ...s.reputation, points: 275, salesToday: { bife_temperado: 2 } };
    const slot = selectMenu(s, SIMULATION).slots[0]!;
    // 6 × 1,2 = 7,2 → 7g; sem escolha, cobra o recomendado novo.
    expect(slot.prices[0]).toMatchObject({ recommended: 7, price: 7 });
    expect(slot.demand).toBeCloseTo(0.97 ** 2);
    expect(slot.prices[0]!.entryChance).toBeCloseTo(0.9 * 0.97 ** 2);
  });
});

describe('preço recomendado calculado', () => {
  it('ingredientes (2/4/8/13) × margem da raridade; bebida com margem 1', () => {
    expect(RECIPES.bife_temperado.recommendedPrice).toEqual({ comum: 6 });
    expect(RECIPES.carne_cozida_fina.recommendedPrice).toEqual({ incomum: 12 });
    expect(RECIPES.file_especiarias.recommendedPrice).toEqual({ raro: 25, epico: 40 });
    expect(RECIPES.salada_frutas.recommendedPrice).toEqual({ comum: 6, incomum: 12 });
    expect(RECIPES.cerveja.recommendedPrice).toEqual({ comum: 4 });
  });
});

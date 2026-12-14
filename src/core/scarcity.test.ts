import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import { RECIPES } from '../data/recipes';
import { rollDrop } from './generators';
import { createSeededRng } from './rng';
import { ingredientValue, scarcityWeights } from './scarcity';

/** Todas as plantas numa lista só (como era a Floresta antes das Colinas): testa o sorteio em si. */
const ALL_PLANTS = ['ervas', 'ervas_finas', 'especiarias', 'frutas', 'cevada'] as const;

describe('escassez pelo preço dos pratos', () => {
  it('valor = menor preço por unidade entre os pratos que usam o ingrediente', () => {
    expect(ingredientValue('ervas', 'comum', RECIPES)).toBe(3); // Bife 6g ÷ 2
    expect(ingredientValue('frutas', 'comum', RECIPES)).toBe(2.5); // Salada 5g ÷ 2
    expect(ingredientValue('ervas_finas', 'incomum', RECIPES)).toBe(6); // Carne Cozida 12g ÷ 2
    expect(ingredientValue('frutas', 'incomum', RECIPES)).toBe(5); // Salada 10g ÷ 2
    expect(ingredientValue('especiarias', 'epico', RECIPES)).toBe(12.5); // Filé raro 25g ÷ 2 (aceita épica)
    expect(ingredientValue('ervas', 'epico', RECIPES)).toBeNull();
  });

  it('expoente 0 deixa tudo igual; 1 é inversamente proporcional ao valor', () => {
    expect(scarcityWeights(['ervas', 'frutas'], 'comum', RECIPES, { exponent: 0 })).toEqual([1, 1]);
    const [ervas, frutas] = scarcityWeights(['ervas', 'frutas'], 'comum', RECIPES, { exponent: 1 });
    expect(ervas! / (ervas! + frutas!)).toBeCloseTo(2.5 / 5.5); // ~45%
  });

  it('ingrediente sem prato recebe o valor médio', () => {
    const w = scarcityWeights(['ervas', 'carne'], 'epico', RECIPES, { exponent: 1 });
    expect(w[0]).toBeCloseTo(w[1]!);
  });

  it('na coleta, o mais valioso sai menos dentro da raridade', () => {
    const rng = createSeededRng(9);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 40_000; i++) {
      const d = rollDrop(rng.next, ALL_PLANTS, SIMULATION);
      const key = `${d.itemId}:${d.rarity}`;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    const pct = (k: string) => (counts[k] ?? 0) / 40_000;
    // Comuns: Ervas (valor 3), Frutas (2,5) e Cevada (2) → pesos 1/3, 2/5 e 1/2.
    const commons = 1 / 3 + 2 / 5 + 1 / 2;
    expect(pct('ervas:comum')).toBeCloseTo((0.6 * (1 / 3)) / commons, 1);
    expect(pct('frutas:comum')).toBeCloseTo((0.6 * (2 / 5)) / commons, 1);
    expect(pct('cevada:comum')).toBeCloseTo((0.6 * (1 / 2)) / commons, 1);
    expect(pct('ervas_finas:incomum')).toBeCloseTo(0.25 * (5 / 11), 1);
    expect(pct('especiarias:raro')).toBeCloseTo(0.1, 1);
    expect(pct('especiarias:epico')).toBeCloseTo(0.05, 1);
  });
});

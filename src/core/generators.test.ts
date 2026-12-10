import { describe, expect, it } from 'vitest';
import { GENERATORS } from '../data/balance';
import { applyProduction, getGeneratorCost } from './generators';

const owned = (hunter: number, waiter: number) => ({
  hunter: { owned: hunter },
  waiter: { owned: waiter },
});

describe('custo dos geradores', () => {
  it('escala como base × 1.15^quantidade, arredondado para baixo', () => {
    expect(getGeneratorCost(GENERATORS.hunter, 0)).toBe(10);
    expect(getGeneratorCost(GENERATORS.hunter, 1)).toBe(11); // 11.5
    expect(getGeneratorCost(GENERATORS.hunter, 2)).toBe(13); // 13.225
    expect(getGeneratorCost(GENERATORS.hunter, 10)).toBe(Math.floor(10 * 1.15 ** 10));
  });

  it('é crescente com a quantidade', () => {
    for (let n = 0; n < 50; n++) {
      expect(getGeneratorCost(GENERATORS.waiter, n + 1)).toBeGreaterThanOrEqual(
        getGeneratorCost(GENERATORS.waiter, n),
      );
    }
  });
});

describe('produção', () => {
  it('Caçador produz ingredientes por segundo durante o Dia', () => {
    const r = applyProduction({ ingredients: 0, gold: 0 }, owned(3, 0), 'day', 2, GENERATORS);
    expect(r).toEqual({ ingredients: 6, gold: 0 });
  });

  it('nada é produzido à noite', () => {
    const start = { ingredients: 5, gold: 5 };
    const r = applyProduction(start, owned(4, 4), 'night', 10, GENERATORS);
    expect(r).toEqual(start);
  });

  it('Garçom converte até a capacidade', () => {
    const r = applyProduction({ ingredients: 10, gold: 0 }, owned(0, 2), 'day', 1, GENERATORS);
    expect(r).toEqual({ ingredients: 8, gold: 2 });
  });

  it('Garçom é limitado pelos ingredientes disponíveis', () => {
    const r = applyProduction({ ingredients: 3, gold: 0 }, owned(0, 10), 'day', 1, GENERATORS);
    expect(r).toEqual({ ingredients: 0, gold: 3 });
  });

  it('Caçador produz antes de o Garçom converter', () => {
    const r = applyProduction({ ingredients: 0, gold: 0 }, owned(1, 1), 'day', 1, GENERATORS);
    expect(r).toEqual({ ingredients: 0, gold: 1 });
  });

  it('não altera o objeto de entrada', () => {
    const start = { ingredients: 1, gold: 0 };
    applyProduction(start, owned(1, 1), 'day', 1, GENERATORS);
    expect(start).toEqual({ ingredients: 1, gold: 0 });
  });
});

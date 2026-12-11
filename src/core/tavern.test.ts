import { describe, expect, it } from 'vitest';
import { CUSTOMERS, SIMULATION } from '../data/balance';
import { RECIPES } from '../data/recipes';
import { addItem, countItem, createInventory } from './inventory';
import { dishPrice, entryChance, resolveArrival, type Menu } from './tavern';
import { fixedRng } from './test-utils';

const withDishes = () => {
  let i = createInventory(SIMULATION.inventory);
  i = addItem(i, 'bife_temperado', 'comum', 2, SIMULATION.inventory).inventory;
  i = addItem(i, 'salada_frutas', 'incomum', 1, SIMULATION.inventory).inventory;
  i = addItem(i, 'salada_frutas', 'comum', 1, SIMULATION.inventory).inventory;
  return i;
};

describe('chance de entrar', () => {
  it('60% no preço recomendado, cai com o quadrado do preço e fica entre 5% e 95%', () => {
    expect(entryChance(1, CUSTOMERS)).toBeCloseTo(0.6);
    expect(entryChance(2, CUSTOMERS)).toBeCloseTo(0.15);
    expect(entryChance(0.8, CUSTOMERS)).toBeCloseTo(0.9375);
    expect(entryChance(0.5, CUSTOMERS)).toBe(0.95);
    expect(entryChance(10, CUSTOMERS)).toBe(0.05);
  });

  it('preço cobrado = recomendado × fator, arredondado, mínimo 1', () => {
    expect(dishPrice(RECIPES.bife_temperado, 'comum', 1)).toBe(6);
    expect(dishPrice(RECIPES.bife_temperado, 'comum', 1.5)).toBe(9);
    expect(dishPrice(RECIPES.file_especiarias, 'epico', 0.5)).toBe(20);
  });
});

describe('cliente na porta', () => {
  const menu: Menu = [
    { recipeId: 'bife_temperado', priceFactor: 1 },
    { recipeId: 'salada_frutas', priceFactor: 2 },
  ];

  it('sem prato pronto no cardápio, passa direto e não usa o RNG', () => {
    let calls = 0;
    const rng = () => {
      calls++;
      return 0;
    };
    const empty = createInventory(SIMULATION.inventory);
    expect(resolveArrival(empty, menu, SIMULATION, rng)).toEqual({
      outcome: 'no-stock',
      inventory: empty,
      diner: null,
    });
    expect(calls).toBe(0);
  });

  it('entra, tira 1 prato do estoque e vai pagar o preço', () => {
    const r = resolveArrival(withDishes(), menu, SIMULATION, fixedRng(0, 0.59));
    expect(r.outcome).toBe('entered');
    expect(r.diner).toEqual({ dishId: 'bife_temperado', rarity: 'comum', price: 6, remaining: 5 });
    expect(countItem(r.inventory, 'bife_temperado')).toBe(1);
  });

  it('desiste quando o sorteio passa da chance', () => {
    const start = withDishes();
    const r = resolveArrival(start, menu, SIMULATION, fixedRng(0, 0.6));
    expect(r).toEqual({ outcome: 'declined', inventory: start, diner: null });
  });

  it('serve a raridade mais baixa primeiro e cobra pela raridade servida', () => {
    const r = resolveArrival(withDishes(), menu, SIMULATION, fixedRng(0.99, 0.1));
    expect(r.diner).toEqual({ dishId: 'salada_frutas', rarity: 'comum', price: 10, remaining: 5 });
    expect(countItem(r.inventory, 'salada_frutas', 'incomum')).toBe(1);
  });

  it('ignora slots vazios e pratos sem estoque', () => {
    let i = createInventory(SIMULATION.inventory);
    i = addItem(i, 'salada_frutas', 'comum', 1, SIMULATION.inventory).inventory;
    const r = resolveArrival(i, [null, ...menu], SIMULATION, fixedRng(0, 0));
    expect(r.diner?.dishId).toBe('salada_frutas');
  });
});

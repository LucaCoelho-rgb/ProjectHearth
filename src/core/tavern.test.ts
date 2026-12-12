import { describe, expect, it } from 'vitest';
import { CUSTOMERS } from '../data/balance';
import { SIMULATION } from '../data/simulation';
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
  it('60% no preço recomendado, cai com e^−(fator−1) e fica entre 5% e 95%', () => {
    expect(entryChance(1, CUSTOMERS)).toBeCloseTo(0.6);
    expect(entryChance(2, CUSTOMERS)).toBeCloseTo(0.6 * Math.exp(-1));
    expect(entryChance(0.8, CUSTOMERS)).toBeCloseTo(0.6 * Math.exp(0.2));
    expect(entryChance(0.5, CUSTOMERS)).toBe(0.95);
    expect(entryChance(10, CUSTOMERS)).toBe(0.05);
    expect(entryChance(-5, CUSTOMERS)).toBe(0.95);
  });

  it('o ouro por cliente (chance × fator) é máximo no preço recomendado', () => {
    const value = (f: number) => entryChance(f, CUSTOMERS) * f;
    for (const f of [0.5, 0.8, 0.9, 1.1, 1.2, 1.5, 2]) expect(value(f)).toBeLessThan(value(1));
  });

  it('a fórmula antiga (power) continua disponível como regra', () => {
    const old = { ...CUSTOMERS, chance: { kind: 'power' as const, base: 0.6, exponent: 2 } };
    expect(entryChance(2, old)).toBeCloseTo(0.15);
    expect(entryChance(0.8, old)).toBeCloseTo(0.9375);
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
  const noDrinks: Menu = [null];
  const order = (itemId: string, rarity: string, price: number) => ({
    items: [{ itemId, rarity, price }],
    price,
    status: 'ordered',
    remaining: SIMULATION.customers.serviceSeconds,
  });

  it('sem prato pronto no cardápio, passa direto e não usa o RNG', () => {
    let calls = 0;
    const rng = () => {
      calls++;
      return 0;
    };
    const empty = createInventory(SIMULATION.inventory);
    expect(resolveArrival(empty, menu, noDrinks, SIMULATION, rng)).toEqual({
      outcome: 'no-stock',
      inventory: empty,
      diner: null,
    });
    expect(calls).toBe(0);
  });

  it('entra, tira 1 prato do estoque e vai pagar o preço', () => {
    const r = resolveArrival(withDishes(), menu, noDrinks, SIMULATION, fixedRng(0, 0.59));
    expect(r.outcome).toBe('entered');
    expect(r.diner).toEqual(order('bife_temperado', 'comum', 6));
    expect(countItem(r.inventory, 'bife_temperado')).toBe(1);
  });

  it('desiste quando o sorteio passa da chance', () => {
    const start = withDishes();
    const r = resolveArrival(start, menu, noDrinks, SIMULATION, fixedRng(0, 0.6));
    expect(r).toEqual({ outcome: 'declined', inventory: start, diner: null });
  });

  it('escolhe o prato com peso pelo preço recomendado (Filé raro 25 × Bife 6)', () => {
    let inv = createInventory(SIMULATION.inventory);
    inv = addItem(inv, 'bife_temperado', 'comum', 2, SIMULATION.inventory).inventory;
    inv = addItem(inv, 'file_especiarias', 'raro', 2, SIMULATION.inventory).inventory;
    const two: Menu = [
      { recipeId: 'bife_temperado', priceFactor: 1 },
      { recipeId: 'file_especiarias', priceFactor: 1 },
    ];
    // Pesos 6 e 25 (total 31): 0,19 × 31 = 5,9 → Bife; 0,2 × 31 = 6,2 → Filé.
    expect(resolveArrival(inv, two, noDrinks, SIMULATION, fixedRng(0.19, 0)).diner?.items[0]?.itemId).toBe(
      'bife_temperado',
    );
    expect(resolveArrival(inv, two, noDrinks, SIMULATION, fixedRng(0.2, 0)).diner?.items[0]?.itemId).toBe(
      'file_especiarias',
    );
    // Com a regra uniforme, 0,2 cairia no Bife (primeira metade).
    const uniform = { ...SIMULATION, customers: { ...SIMULATION.customers, choice: { kind: 'uniform' as const } } };
    expect(resolveArrival(inv, two, noDrinks, uniform, fixedRng(0.2, 0)).diner?.items[0]?.itemId).toBe(
      'bife_temperado',
    );
  });

  it('serve a raridade mais baixa primeiro e cobra pela raridade servida', () => {
    const r = resolveArrival(withDishes(), menu, noDrinks, SIMULATION, fixedRng(0.99, 0.1));
    expect(r.diner).toEqual(order('salada_frutas', 'comum', 10));
    expect(countItem(r.inventory, 'salada_frutas', 'incomum')).toBe(1);
  });

  it('ignora slots vazios e pratos sem estoque', () => {
    let i = createInventory(SIMULATION.inventory);
    i = addItem(i, 'salada_frutas', 'comum', 1, SIMULATION.inventory).inventory;
    const r = resolveArrival(i, [null, ...menu], noDrinks, SIMULATION, fixedRng(0, 0));
    expect(r.diner?.items[0]?.itemId).toBe('salada_frutas');
  });
});

describe('bebidas no pedido', () => {
  const dishes: Menu = [{ recipeId: 'bife_temperado', priceFactor: 1 }, null];
  const drinks: Menu = [{ recipeId: 'cerveja', priceFactor: 1 }];
  const stock = () => {
    let i = createInventory(SIMULATION.inventory);
    i = addItem(i, 'bife_temperado', 'comum', 2, SIMULATION.inventory).inventory;
    i = addItem(i, 'cerveja', 'comum', 2, SIMULATION.inventory).inventory;
    return i;
  };
  const items = (r: ReturnType<typeof resolveArrival>) => r.diner?.items.map((item) => item.itemId);

  it('com os dois disponíveis: 45% só prato, 30% só bebida, 25% os dois', () => {
    // 1º sorteio = tipo do pedido; depois a escolha de cada item e a chance de entrar.
    expect(items(resolveArrival(stock(), dishes, drinks, SIMULATION, fixedRng(0.44, 0, 0)))).toEqual([
      'bife_temperado',
    ]);
    expect(items(resolveArrival(stock(), dishes, drinks, SIMULATION, fixedRng(0.46, 0, 0)))).toEqual(['cerveja']);
    expect(items(resolveArrival(stock(), dishes, drinks, SIMULATION, fixedRng(0.74, 0, 0)))).toEqual(['cerveja']);
    const both = resolveArrival(stock(), dishes, drinks, SIMULATION, fixedRng(0.76, 0, 0, 0));
    expect(items(both)).toEqual(['bife_temperado', 'cerveja']);
    expect(both.diner?.price).toBe(6 + 4);
    expect(countItem(both.inventory, 'cerveja')).toBe(1);
  });

  it('só bebida no estoque: pede bebida sem sortear o tipo', () => {
    let i = createInventory(SIMULATION.inventory);
    i = addItem(i, 'cerveja', 'comum', 1, SIMULATION.inventory).inventory;
    expect(items(resolveArrival(i, dishes, drinks, SIMULATION, fixedRng(0, 0)))).toEqual(['cerveja']);
  });

  it('pedido duplo: chance de entrar = média das chances dos itens', () => {
    const cheapBeer: Menu = [{ recipeId: 'cerveja', priceFactor: 2 }];
    // Bife a 100% (60%) + Cerveja a 200% (≈22,1%): média ≈ 41%.
    const mean = (0.6 + 0.6 * Math.exp(-1)) / 2;
    expect(resolveArrival(stock(), dishes, cheapBeer, SIMULATION, fixedRng(0.9, 0, 0, mean - 0.01)).outcome).toBe(
      'entered',
    );
    expect(resolveArrival(stock(), dishes, cheapBeer, SIMULATION, fixedRng(0.9, 0, 0, mean + 0.01)).outcome).toBe(
      'declined',
    );
  });
});

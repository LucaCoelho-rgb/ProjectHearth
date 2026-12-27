import { describe, expect, it } from 'vitest';
import { STAFF } from '../data/balance';
import { SIMULATION } from '../data/simulation';
import { applyAction } from './actions';
import { addItem } from './inventory';
import { step } from './loop';
import { migrate } from './save';
import { attendants, capacity, customerInterval, occupancy, servingTickets, waiterCost } from './service';
import { createInitialState, SCHEMA_VERSION, type GameState } from './state';
import type { Diner } from './tavern';

const act = (s: GameState, a: Parameters<typeof applyAction>[1]) => {
  const r = applyAction(s, a, SIMULATION);
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

const diner = (ticket: number, status: Diner['status'] = 'ordered', remaining = 3): Diner => ({
  items: [{ itemId: 'bife_temperado', rarity: 'comum', price: 6 }],
  price: 6,
  status,
  ticket,
  remaining,
});

/** Partida rodando de Dia, sem herói chegando, com Bifes no cardápio. */
const open = (bifes = 10): GameState => {
  let s: GameState = { ...createInitialState(1), isPaused: false };
  s.inventory = addItem(s.inventory, 'bife_temperado', 'comum', bifes, SIMULATION.inventory).inventory;
  s = act(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado' });
  s = act(s, { type: 'setMenuPrice', slotIndex: 0, rarity: 'comum', price: 3 });
  s.heroes = { ...s.heroes, nextHeroIn: 1000 };
  return s;
};

describe('reputação e fluxo de clientes', () => {
  it('intervalo = 15s ÷ (1 + 2% × vendas), mínimo 5s', () => {
    expect(customerInterval(0, SIMULATION.customers)).toBe(15);
    expect(customerInterval(50, SIMULATION.customers)).toBeCloseTo(7.5);
    expect(customerInterval(100, SIMULATION.customers)).toBe(5);
    expect(customerInterval(1000, SIMULATION.customers)).toBe(5);
  });

  it('o próximo cliente usa o intervalo da reputação atual', () => {
    let s = open();
    s.reputation = { sales: 50, points: 50, salesToday: {} };
    s.tavern = { ...s.tavern, nextCustomerIn: 0.1 };
    s = step(s, 0.2, SIMULATION);
    expect(s.tavern.nextCustomerIn).toBeCloseTo(7.4);
  });
});

describe('lotação', () => {
  it('conta clientes e heróis (menos os prontos para recrutar); Salão abre lugar', () => {
    const s = createInitialState();
    s.tavern = { ...s.tavern, diners: [diner(1), diner(2, 'eating')] };
    // Só o status importa para a lotação.
    const visitors = [{ status: 'waiting' }, { status: 'ready' }] as GameState['heroes']['visitors'];
    expect(occupancy(s.tavern, { visitors })).toBe(3);
    expect(capacity(SIMULATION.customers, s.upgrades, SIMULATION.upgrades)).toBe(3);
    expect(capacity(SIMULATION.customers, { ...s.upgrades, salao: 3 }, SIMULATION.upgrades)).toBe(6);
  });

  it('cheia: o cliente vai embora sem pedir e conta como "lotado"', () => {
    let s = open();
    s.tavern = {
      ...s.tavern,
      nextCustomerIn: 0.1,
      diners: [diner(1, 'eating', 9), diner(2, 'eating', 9), diner(3, 'eating', 9)],
      nextTicket: 4,
    };
    s = step(s, 0.2, SIMULATION);
    expect(s.stats).toMatchObject({ customersPassed: 1, customersTurnedAway: 1 });
    expect(s.tavern.diners).toHaveLength(3);
    expect(s.tavern.nextCustomerIn).toBeCloseTo(14.9);
  });

  it('cheia: a chance de herói é perdida (o garantido tenta de novo depois)', () => {
    let s = open();
    s.tavern = {
      ...s.tavern,
      nextCustomerIn: 99,
      diners: [diner(1, 'eating', 9), diner(2, 'eating', 9), diner(3, 'eating', 9)],
      nextTicket: 4,
    };
    s.heroes = { ...s.heroes, nextHeroIn: 0.1 };
    s = step(s, 0.2, SIMULATION);
    expect(s.heroes.visitors).toEqual([]);
    expect(s.heroes.guaranteedDone).toBe(false);
    expect(s.heroes.nextHeroIn).toBeCloseTo(SIMULATION.heroes.arrivalSeconds - 0.1);
  });
});

describe('atendimento', () => {
  it('atende as menores senhas, uma por atendente', () => {
    const tavern = { diners: [diner(3), diner(1), diner(2, 'eating')] };
    expect(servingTickets(tavern, { visitors: [] }, 1)).toEqual(new Set([1]));
    expect(servingTickets(tavern, { visitors: [] }, 2)).toEqual(new Set([1, 3]));
  });

  it('com só o taverneiro, o 2º espera o 1º ser atendido; com um Garçom, os dois são atendidos juntos', () => {
    const two = (waiters: number) => {
      let s = open();
      s.staff = { waiters };
      s.tavern = { ...s.tavern, nextCustomerIn: 99, diners: [diner(1), diner(2)], nextTicket: 3 };
      return step(s, 3, SIMULATION);
    };
    expect(two(0).tavern.diners.map((d) => [d.status, d.remaining])).toEqual([
      ['eating', 5],
      ['ordered', 3],
    ]);
    expect(two(1).tavern.diners.map((d) => d.status)).toEqual(['eating', 'eating']);
  });

  it('contratar Garçom: 20g, ×1,5 a cada contratação, +1 atendente', () => {
    expect([0, 1, 2, 3].map((n) => waiterCost(STAFF, n))).toEqual([20, 30, 45, 67]);
    let s: GameState = { ...createInitialState(), resources: { gold: 50 } };
    expect(attendants(s.staff, STAFF)).toBe(1);
    s = act(s, { type: 'hireWaiter' });
    s = act(s, { type: 'hireWaiter' });
    expect(s.staff.waiters).toBe(2);
    expect(s.resources.gold).toBe(0);
    expect(attendants(s.staff, STAFF)).toBe(3);
    const r = applyAction(s, { type: 'hireWaiter' }, SIMULATION);
    expect(r.ok === false && r.error).toBe('insufficient-resources');
  });
});

describe('cardápio de bebidas', () => {
  it('bebida só entra na seção de bebidas e prato só na de pratos', () => {
    let s = createInitialState();
    s.knownRecipes = [...s.knownRecipes, 'cerveja'];
    s.inventory = addItem(s.inventory, 'cerveja', 'comum', 1, SIMULATION.inventory).inventory;
    s.inventory = addItem(s.inventory, 'bife_temperado', 'comum', 1, SIMULATION.inventory).inventory;
    const wrong = applyAction(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'cerveja' }, SIMULATION);
    expect(wrong.ok === false && wrong.error).toBe('wrong-section');
    const wrong2 = applyAction(
      s,
      { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado', section: 'drink' },
      SIMULATION,
    );
    expect(wrong2.ok === false && wrong2.error).toBe('wrong-section');
    s = act(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'cerveja', section: 'drink' });
    s = act(s, { type: 'setMenuPrice', slotIndex: 0, rarity: 'comum', price: 6, section: 'drink' });
    expect(s.drinkMenu).toEqual([{ recipeId: 'cerveja', prices: { comum: 6 } }]);
    expect(s.menu).toEqual([null, null]);
  });
});

describe('save v13', () => {
  it('migra do schema 12: cada nível do Garçom vira 1 Garçom, quem comia segue comendo', () => {
    const current = createInitialState();
    const { drinkMenu: _d, staff: _s, ...rest } = current;
    const v12 = {
      schemaVersion: 12,
      savedAt: 1,
      state: {
        ...rest,
        schemaVersion: 12,
        tavern: { nextCustomerIn: 4, diners: [{ dishId: 'bife_temperado', rarity: 'comum', price: 6, remaining: 2 }] },
        kitchen: { queue: [], timeMultiplier: 1 },
        upgrades: { muralhas: 1, reforco: 0, cardapio: 0, fogao: 0, garcom: 2 },
        stats: { ...current.stats, customersTurnedAway: undefined },
      },
    };
    const r = migrate(v12);
    if (!r.ok) throw new Error(r.error);
    const s = r.save.state;
    expect(r.save.schemaVersion).toBe(SCHEMA_VERSION);
    expect(s.staff).toEqual({ waiters: 2 });
    expect(s.upgrades).toEqual({ muralhas: 1, reforco: 0, cardapio: 0, fogao: 0, linhas: 0, salao: 0, despensa: 0 });
    expect(s.tavern).toEqual({ nextCustomerIn: 4, nextTicket: 2, diners: [diner(1, 'eating', 2)] });
    expect(s.kitchen.drinks).toEqual([]);
    expect(s.drinkMenu).toEqual([null]);
    expect(s.stats.customersTurnedAway).toBe(0);
  });
});

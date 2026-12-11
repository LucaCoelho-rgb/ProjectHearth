import { describe, expect, it } from 'vitest';
import { CLOCK, SIMULATION } from '../data/balance';
import { addItem } from './inventory';
import { selectClock, selectGenerators, selectInventory, selectKitchen, selectMenu, selectTavern } from './selectors';
import { createInitialState } from './state';

describe('selectGenerators', () => {
  it('expõe quantidade, próximo custo, itens e próxima entrega', () => {
    const state = createInitialState();
    state.isPaused = false;
    state.generators.hunter = { owned: 1, timers: [4.2], firstActionDone: false };
    state.resources.gold = 10;
    const [hunter, gatherer] = selectGenerators(state, SIMULATION);
    expect(hunter).toMatchObject({
      id: 'hunter',
      name: 'Caçador',
      owned: 1,
      nextCost: 11,
      affordable: false,
      active: true,
      outputNames: ['Carne'],
      nextDeliveryIn: 5,
    });
    expect(gatherer).toMatchObject({ id: 'gatherer', name: 'Coletor', nextCost: 10, affordable: true, nextDeliveryIn: null });
  });

  it('inativos à noite ou pausados', () => {
    const state = createInitialState();
    expect(selectGenerators(state, SIMULATION).every((g) => !g.active)).toBe(true);
    state.isPaused = false;
    state.clock.phase = 'night';
    expect(selectGenerators(state, SIMULATION).every((g) => !g.active)).toBe(true);
  });
});

describe('selectClock', () => {
  it('começa pausado, com o tempo cheio e podendo pular para a Noite', () => {
    expect(selectClock(createInitialState(), CLOCK)).toEqual({
      phase: 'day',
      secondsRemaining: 60,
      progress: 0,
      dayNumber: 1,
      isPaused: true,
      canSkipToNight: true,
    });
  });

  it('arredonda o tempo restante para cima e calcula o progresso', () => {
    const state = createInitialState();
    state.clock.phaseRemaining = 14.2;
    expect(selectClock(state, CLOCK)).toMatchObject({ secondsRemaining: 15 });
    expect(selectClock(state, CLOCK).progress).toBeCloseTo(1 - 14.2 / 60);
  });
});

describe('selectInventory', () => {
  it('mostra nomes, raridade, tags e ocupação', () => {
    const state = createInitialState();
    state.inventory = addItem(state.inventory, 'ervas', 'comum', 3, SIMULATION.inventory).inventory;
    const view = selectInventory(state, SIMULATION);
    expect(view).toMatchObject({ used: 1, capacity: 20, maxStack: 10, itemsLost: 0 });
    expect(view.slots[0]).toEqual({
      index: 0,
      itemId: 'ervas',
      name: 'Ervas',
      rarity: 'comum',
      rarityName: 'Comum',
      quantity: 3,
      tags: ['Terroso'],
    });
    expect(view.slots[1]).toBeNull();
  });
});

describe('cozinha, cardápio e salão', () => {
  it('selectKitchen mostra receitas, exigências e se dá para cozinhar', () => {
    const state = createInitialState();
    state.inventory = addItem(state.inventory, 'carne', 'comum', 1, SIMULATION.inventory).inventory;
    state.inventory = addItem(state.inventory, 'ervas', 'comum', 2, SIMULATION.inventory).inventory;
    const [bife, , file] = selectKitchen(state, SIMULATION);
    expect(bife).toMatchObject({ recipeId: 'bife_temperado', name: 'Bife Temperado', tags: ['Terroso'] });
    expect(bife!.options[0]).toMatchObject({ rarity: 'comum', canCook: true, blocker: null, inStock: 0 });
    expect(bife!.options[0]!.requirements).toEqual([
      { name: 'Carne', quantity: 1, rarityNames: ['Comum'], have: 1 },
      { name: 'Ervas', quantity: 1, rarityNames: ['Comum'], have: 2 },
    ]);
    expect(file!.options.map((o) => [o.rarity, o.canCook, o.blocker])).toEqual([
      ['raro', false, 'missing-ingredients'],
      ['epico', false, 'missing-ingredients'],
    ]);
    expect(file!.options[1]!.requirements[1]!.rarityNames).toEqual(['Raro', 'Épico']);
  });

  it('selectMenu mostra preço por raridade, chance e estoque', () => {
    const state = createInitialState();
    state.menu = [{ recipeId: 'salada_frutas', priceFactor: 2 }, null];
    state.inventory = addItem(state.inventory, 'salada_frutas', 'comum', 3, SIMULATION.inventory).inventory;
    const view = selectMenu(state, SIMULATION);
    expect(view.slots[0]).toMatchObject({ name: 'Salada de Frutas', priceFactor: 2, inStock: 3 });
    expect(view.slots[0]!.entryChance).toBeCloseTo(0.15);
    expect(view.slots[0]!.prices.map((p) => p.price)).toEqual([10, 20]);
    expect(view.slots[1]).toMatchObject({ recipeId: null, inStock: 0 });
    expect(view.choices).toHaveLength(4);
  });

  it('selectTavern mostra o próximo cliente, quem está comendo e o total de vendas', () => {
    const state = createInitialState();
    state.tavern = { nextCustomerIn: 3.2, diners: [{ dishId: 'bife_temperado', rarity: 'comum', price: 6, remaining: 1.5 }] };
    expect(selectTavern(state, SIMULATION)).toEqual({
      nextCustomerIn: 4,
      diners: [{ name: 'Bife Temperado', rarityName: 'Comum', price: 6, secondsLeft: 2 }],
      customersPassed: 0,
      customersServed: 0,
      goldEarned: 0,
      menuHasStock: false,
    });
    state.clock.phase = 'night';
    expect(selectTavern(state, SIMULATION).nextCustomerIn).toBeNull();
  });
});

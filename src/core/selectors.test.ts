import { describe, expect, it } from 'vitest';
import { CLOCK, SIMULATION } from '../data/balance';
import { addItem } from './inventory';
import { selectClock, selectGenerators, selectInventory } from './selectors';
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
      tags: ['terroso'],
    });
    expect(view.slots[1]).toBeNull();
  });
});

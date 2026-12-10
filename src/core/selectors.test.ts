import { describe, expect, it } from 'vitest';
import { CLOCK, GENERATORS } from '../data/balance';
import { selectClock, selectGenerators } from './selectors';
import { createInitialState } from './state';

describe('selectGenerators', () => {
  it('expõe quantidade, próximo custo e se dá para comprar', () => {
    const state = createInitialState();
    state.generators.hunter.owned = 1;
    state.resources.gold = 10;
    const [hunter, waiter] = selectGenerators(state, GENERATORS);
    expect(hunter).toMatchObject({ id: 'hunter', name: 'Caçador', owned: 1, nextCost: 11, affordable: false });
    expect(waiter).toMatchObject({ id: 'waiter', name: 'Garçom', owned: 0, nextCost: 10, affordable: true });
  });

  it('marca geradores inativos à noite', () => {
    const state = createInitialState();
    state.clock.phase = 'night';
    expect(selectGenerators(state, GENERATORS).every((g) => !g.active)).toBe(true);
  });
});

describe('selectClock', () => {
  it('arredonda o tempo restante para cima e calcula o progresso', () => {
    const state = createInitialState();
    state.clock.phaseRemaining = 14.2;
    expect(selectClock(state, CLOCK)).toMatchObject({ phase: 'day', secondsRemaining: 15 });
    expect(selectClock(state, CLOCK).progress).toBeCloseTo(1 - 14.2 / 30);
  });

  it('começa com progresso 0 e o tempo cheio', () => {
    expect(selectClock(createInitialState(), CLOCK)).toEqual({
      phase: 'day',
      secondsRemaining: 30,
      progress: 0,
      dayNumber: 1,
    });
  });
});

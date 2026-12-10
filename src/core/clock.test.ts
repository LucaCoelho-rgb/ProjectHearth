import { describe, expect, it } from 'vitest';
import { CLOCK } from '../data/balance';
import { advanceClock } from './clock';
import { createInitialState } from './state';

describe('relógio Dia/Noite', () => {
  it('começa no Dia 1 com 30s restantes', () => {
    const { clock } = createInitialState();
    expect(clock).toEqual({ phase: 'day', phaseRemaining: 30, dayNumber: 1 });
  });

  it('desconta o tempo dentro da fase', () => {
    const r = advanceClock(createInitialState().clock, 10, CLOCK);
    expect(r).toEqual({
      clock: { phase: 'day', phaseRemaining: 20, dayNumber: 1 },
      consumedSeconds: 10,
      phaseChanged: false,
    });
  });

  it('para na fronteira e passa para a Noite (15s)', () => {
    const r = advanceClock(createInitialState().clock, 45, CLOCK);
    expect(r.consumedSeconds).toBe(30);
    expect(r.phaseChanged).toBe(true);
    expect(r.clock).toEqual({ phase: 'night', phaseRemaining: 15, dayNumber: 1 });
  });

  it('a Noite volta para o Dia e incrementa o contador', () => {
    const r = advanceClock({ phase: 'night', phaseRemaining: 15, dayNumber: 1 }, 15, CLOCK);
    expect(r.clock).toEqual({ phase: 'day', phaseRemaining: 30, dayNumber: 2 });
  });
});

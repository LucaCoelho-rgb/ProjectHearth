import { describe, expect, it } from 'vitest';
import { CLOCK } from '../data/balance';
import { advanceClock, skipToNight } from './clock';
import { createInitialState } from './state';

describe('relógio Dia/Noite', () => {
  it('começa no Dia 1 com 60s restantes', () => {
    const { clock } = createInitialState();
    expect(clock).toEqual({ phase: 'day', phaseRemaining: 60, dayNumber: 1 });
  });

  it('desconta o tempo dentro da fase', () => {
    const r = advanceClock(createInitialState().clock, 10, CLOCK);
    expect(r).toEqual({
      clock: { phase: 'day', phaseRemaining: 50, dayNumber: 1 },
      consumedSeconds: 10,
      phaseChanged: false,
    });
  });

  it('para na fronteira e passa para a Noite (45s, teto)', () => {
    const r = advanceClock(createInitialState().clock, 75, CLOCK);
    expect(r.consumedSeconds).toBe(60);
    expect(r.phaseChanged).toBe(true);
    expect(r.clock).toEqual({ phase: 'night', phaseRemaining: 45, dayNumber: 1 });
  });

  it('a Noite volta para o Dia e incrementa o contador', () => {
    const r = advanceClock({ phase: 'night', phaseRemaining: 30, dayNumber: 1 }, 30, CLOCK);
    expect(r.clock).toEqual({ phase: 'day', phaseRemaining: 60, dayNumber: 2 });
  });

  it('skipToNight leva ao início da Noite; de Noite não faz nada', () => {
    const day = { phase: 'day' as const, phaseRemaining: 42, dayNumber: 3 };
    expect(skipToNight(day, CLOCK)).toEqual({ phase: 'night', phaseRemaining: 45, dayNumber: 3 });
    expect(skipToNight({ ...day, phase: 'night' }, CLOCK)).toBeNull();
  });
});

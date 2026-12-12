/** Relógio Dia/Noite e loop de tempo real. Apenas dados. */
import type { ClockConfig } from '../../core/clock';
import type { LoopConfig } from '../../core/loop';

export const CLOCK: ClockConfig = {
  phases: {
    day: { id: 'day', durationSeconds: 60, productionActive: true },
    // Teto da Noite: ela acaba antes, quando a onda cai (COMBAT.endNightWhenWaveCleared).
    night: { id: 'night', durationSeconds: 45, productionActive: false },
  },
  order: ['day', 'night'],
};

export const LOOP: LoopConfig = {
  tickMs: 100,
  maxDtSeconds: 1,
  maxSubstepSeconds: 0.1,
  autosaveSeconds: 10,
  transitionSeconds: 1.5,
};

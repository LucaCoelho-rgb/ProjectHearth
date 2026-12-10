/**
 * Balanceamento da Fase 1. Apenas dados: nenhuma lógica aqui.
 */
import type { ClockConfig } from '../core/clock';
import type { GeneratorConfigMap } from '../core/generators';
import type { LoopConfig, SimulationConfig } from '../core/loop';
import type { ResourceMap } from '../core/state';

export const STARTING_RESOURCES: ResourceMap = {
  ingredients: 0,
  gold: 20,
};

export const CLOCK: ClockConfig = {
  phases: {
    day: { id: 'day', durationSeconds: 30, productionActive: true },
    night: { id: 'night', durationSeconds: 15, productionActive: false },
  },
  order: ['day', 'night'],
};

export const GENERATORS: GeneratorConfigMap = {
  hunter: {
    id: 'hunter',
    name: 'Caçador',
    costResource: 'gold',
    baseCost: 10,
    costMultiplier: 1.15,
    activePhases: ['day'],
    effect: { kind: 'produce', output: 'ingredients', ratePerSecond: 1 },
    order: 0,
  },
  waiter: {
    id: 'waiter',
    name: 'Garçom',
    costResource: 'gold',
    baseCost: 10,
    costMultiplier: 1.15,
    activePhases: ['day'],
    effect: {
      kind: 'convert',
      input: 'ingredients',
      output: 'gold',
      inputPerSecond: 1,
      outputPerInput: 1,
    },
    order: 1,
  },
};

export const LOOP: LoopConfig = {
  tickMs: 100,
  maxDtSeconds: 1,
  maxSubstepSeconds: 0.1,
  autosaveSeconds: 10,
};

export const SIMULATION: SimulationConfig = {
  clock: CLOCK,
  generators: GENERATORS,
};

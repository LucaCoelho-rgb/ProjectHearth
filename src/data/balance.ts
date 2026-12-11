/**
 * Balanceamento. Apenas dados: nenhuma lógica aqui.
 */
import type { ClockConfig } from '../core/clock';
import type { GeneratorConfigMap } from '../core/generators';
import type { InventoryConfig } from '../core/inventory';
import type { LoopConfig, SimulationConfig } from '../core/loop';
import type { ResourceMap } from '../core/state';
import { ITEMS } from './items';
import { RARITIES } from './rarities';

export const STARTING_RESOURCES: ResourceMap = {
  gold: 20,
};

export const CLOCK: ClockConfig = {
  phases: {
    day: { id: 'day', durationSeconds: 60, productionActive: true },
    night: { id: 'night', durationSeconds: 30, productionActive: false },
  },
  order: ['day', 'night'],
};

/** O Dia 1 começa pausado para o jogador ler e se preparar. */
export const START_PAUSED = true;

export const INVENTORY: InventoryConfig = {
  slotCount: 20,
  maxStack: 10,
};

export const GENERATORS: GeneratorConfigMap = {
  hunter: {
    id: 'hunter',
    name: 'Caçador',
    costResource: 'gold',
    baseCost: 10,
    costMultiplier: 1.15,
    activePhases: ['day'],
    actionSeconds: { min: 3, max: 6 },
    outputs: ['carne'],
    firstAction: { itemId: 'carne', rarity: 'comum' },
  },
  gatherer: {
    id: 'gatherer',
    name: 'Coletor',
    costResource: 'gold',
    baseCost: 10,
    costMultiplier: 1.15,
    activePhases: ['day'],
    actionSeconds: { min: 3, max: 6 },
    outputs: ['ervas', 'ervas_finas', 'especiarias', 'frutas'],
    firstAction: { itemId: 'ervas', rarity: 'comum' },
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
  inventory: INVENTORY,
  items: ITEMS,
  rarities: RARITIES,
};

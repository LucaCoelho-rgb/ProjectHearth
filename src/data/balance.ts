/**
 * Balanceamento. Apenas dados: nenhuma lógica aqui.
 */
import type { ClockConfig } from '../core/clock';
import type { GeneratorConfigMap } from '../core/generators';
import type { InventoryConfig } from '../core/inventory';
import type { LoopConfig, SimulationConfig } from '../core/loop';
import type { ResourceMap } from '../core/state';
import type { CustomerConfig, MenuConfig } from '../core/tavern';
import { ITEMS, TAGS } from './items';
import { RARITIES } from './rarities';
import { RECIPES, type RecipeId } from './recipes';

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

/** Receitas conhecidas no início da partida. */
export const STARTING_RECIPES: readonly RecipeId[] = [
  'bife_temperado',
  'carne_cozida_fina',
  'file_especiarias',
  'salada_frutas',
];

export const MENU: MenuConfig = {
  slots: 2,
  // Preço = recomendado × fator; o jogador ajusta de 50% a 200% em passos de 10%.
  priceFactor: { min: 0.5, max: 2, step: 0.1, default: 1 },
};

export const CUSTOMERS: CustomerConfig = {
  arrivalSeconds: 8,
  eatingSeconds: 5,
  // Chance de entrar = 60% × (recomendado / escolhido)^2, limitada a 5–95%.
  baseChance: 0.6,
  exponent: 2,
  minChance: 0.05,
  maxChance: 0.95,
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
  tags: TAGS,
  rarities: RARITIES,
  recipes: RECIPES,
  menu: MENU,
  customers: CUSTOMERS,
};

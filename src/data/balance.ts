/**
 * Balanceamento. Apenas dados: nenhuma lógica aqui.
 */
import type { ClockConfig } from '../core/clock';
import type { GeneratorConfigMap } from '../core/generators';
import type { InventoryConfig } from '../core/inventory';
import type { CookingConfig } from '../core/kitchen';
import type { HeroConfig } from '../core/heroes';
import { HERO_CLASSES, HERO_NAMES, HERO_RARITIES } from './heroes';
import type { CombatConfig } from '../core/combat';
import { ENEMIES } from './enemies';
import { AREAS } from './areas';
import type { TavernUpgradeConfig } from '../core/upgrades';
import { UPGRADES } from './upgrades';
import type { ScarcityConfig } from '../core/scarcity';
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
    actionSeconds: { min: 5, max: 7 },
    firstAction: { itemId: 'carne', rarity: 'comum' },
  },
  gatherer: {
    id: 'gatherer',
    name: 'Coletor',
    costResource: 'gold',
    baseCost: 10,
    costMultiplier: 1.15,
    activePhases: ['day'],
    actionSeconds: { min: 5, max: 7 },
    firstAction: { itemId: 'ervas', rarity: 'comum' },
  },
};

/**
 * Receitas conhecidas no início da partida. As outras chegam por marcos de noites
 * sobrevividas (`COMBAT.recipeUnlocks`).
 */
export const STARTING_RECIPES: readonly RecipeId[] = ['bife_temperado'];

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

/**
 * Tempo de preparo por raridade do prato, em segundos (sorteado na faixa).
 * Upgrades de cozinha (futuros) multiplicam esse tempo por um fator < 1.
 */
export const COOKING: CookingConfig = {
  secondsByRarity: {
    comum: { min: 3, max: 5 },
    incomum: { min: 6, max: 9 },
    raro: { min: 10, max: 15 },
    epico: { min: 16, max: 24 },
  },
  queueLimit: 20,
  batchSizes: [5, 10],
};

/**
 * Escassez dos ingredientes na coleta (ver src/core/scarcity.ts): peso = (1/valor)^expoente,
 * com o valor tirado do preço dos pratos. 0 = todos iguais; 1 = moderado; 2 = forte.
 */
export const SCARCITY: ScarcityConfig = {
  exponent: 1,
};

/**
 * Heróis (Bloco 3). Chances de herói a cada 20s de Dia (15s, 35s, 55s), 50% de aparecer.
 * O primeiro é garantido: Druída comum, que gosta de terroso (Bife Temperado) e espera até a noite.
 */
export const HEROES: HeroConfig = {
  firstArrivalSeconds: 15,
  arrivalSeconds: 20,
  arrivalChance: 0.5,
  waitSeconds: 20,
  eatingSeconds: 5,
  tagWeightBonus: 3,
  teamLimit: 4,
  hungryAttackPercent: -0.5,
  guaranteed: { classId: 'druida', rarity: 'comum' },
};

/**
 * Combate noturno (Bloco 4). Ver src/core/combat.ts e src/data/enemies.ts.
 * Noite 1 = 2 Esqueletos; o orçamento cresce 1 por noite; Lich nas noites 5, 10, 15...
 */
export const COMBAT: CombatConfig = {
  actionSeconds: 2.5,
  armor: 30,
  // Cada golpe, cura, escudo e Regeneração varia ±15% (média igual ao valor base).
  variance: 0.15,
  tavernMaxHp: 400,
  waveBudget: { base: 1, perNight: 1 },
  firstSpawnSeconds: 1,
  spawnIntervalSeconds: 2,
  scalingPerNight: 0.08,
  bossEvery: 5,
  maxEnemies: 8,
  victoryGold: { base: 3, perNight: 2 },
  dropChance: 0.5,
  // Registro da noite inteira (limite só de segurança para o save).
  logSize: 400,
  forms: { urso: { defense: 0.5 }, tigre: { attack: 0.5, speed: 0.2 }, bearBelow: 0.4 },
  recipeUnlocks: [
    { night: 1, recipeId: 'salada_frutas' },
    { night: 2, recipeId: 'carne_cozida_fina' },
    { night: 5, recipeId: 'file_especiarias' },
  ],
};

/**
 * Upgrades, reparo e penalidade da taverna (Bloco 5). Ver src/data/upgrades.ts.
 * Reparo: 0,15 ouro/HP com a taverna quase inteira, até 0,30 quando quase destruída.
 */
export const TAVERN: TavernUpgradeConfig = {
  costGrowth: 1.6,
  repair: { costPerHp: 0.15, steps: [0.25, 1] },
  maxPenalty: 0.5,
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
  areas: AREAS,
  inventory: INVENTORY,
  items: ITEMS,
  tags: TAGS,
  rarities: RARITIES,
  recipes: RECIPES,
  menu: MENU,
  customers: CUSTOMERS,
  cooking: COOKING,
  scarcity: SCARCITY,
  classes: HERO_CLASSES,
  heroRarities: HERO_RARITIES,
  heroNames: HERO_NAMES,
  heroes: HEROES,
  combat: COMBAT,
  enemies: ENEMIES,
  upgrades: UPGRADES,
  tavern: TAVERN,
};

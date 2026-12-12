/**
 * Balanceamento. Apenas dados: nenhuma lógica aqui.
 */
import type { ClockConfig } from '../core/clock';
import type { CollectionRules, GeneratorConfigMap } from '../core/generators';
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
import type { StaffConfig } from '../core/service';
import { ITEMS, TAGS } from './items';
import { RARITIES } from './rarities';
import { RECIPES, type RecipeId } from './recipes';

export const STARTING_RESOURCES: ResourceMap = {
  gold: 20,
};

export const CLOCK: ClockConfig = {
  phases: {
    day: { id: 'day', durationSeconds: 60, productionActive: true },
    // Teto da Noite: ela acaba antes, quando a onda cai (COMBAT.endNightWhenWaveCleared).
    night: { id: 'night', durationSeconds: 45, productionActive: false },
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
 * Coleta só de ingredientes úteis: Caçador/Coletor trazem apenas itens (e raridades) que
 * alguma receita conhecida usa. Para voltar ao sorteio livre, `false`.
 */
export const COLLECTION: CollectionRules = {
  onlyKnownRecipeIngredients: true,
};

/**
 * Receitas conhecidas no início da partida. As outras chegam por marcos de noites
 * sobrevividas (`COMBAT.recipeUnlocks`).
 */
export const STARTING_RECIPES: readonly RecipeId[] = ['bife_temperado'];

export const MENU: MenuConfig = {
  slots: 2,
  // Seção de bebidas do cardápio (v0.2.12).
  drinkSlots: 1,
  // Preço = recomendado × fator; o jogador ajusta de 50% a 200% em passos de 10%.
  priceFactor: { min: 0.5, max: 2, step: 0.1, default: 1 },
};

export const CUSTOMERS: CustomerConfig = {
  // Intervalo entre clientes = base ÷ (1 + perSale × vendas), com piso (v0.2.12; antes, 8s fixos).
  arrival: { baseSeconds: 15, perSale: 0.02, minSeconds: 5 },
  eatingSeconds: 5,
  // Cada atendente leva este tempo para atender uma pessoa antes de ela começar a comer.
  serviceSeconds: 3,
  // Lugares na taverna: clientes e heróis esperando ou comendo (upgrade Salão soma).
  capacity: 3,
  // Pedido quando há prato e bebida no cardápio; com só um dos dois, pede esse.
  order: { dishOnly: 0.45, drinkOnly: 0.3, both: 0.25 },
  // Escolha do prato com peso pelo preço recomendado (antes: { kind: 'uniform' }).
  choice: { kind: 'byPrice', exponent: 1 },
  // Chance de entrar = 60% × e^−(fator − 1), limitada a 5–95%: o ouro por cliente é máximo
  // no preço recomendado. Fórmula antiga: { kind: 'power', base: 0.6, exponent: 2 }.
  chance: { kind: 'exponential', base: 0.6, k: 1 },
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
  // Fila de pratos (era 20 até a v0.2.11); Linhas de produção somam pratos em paralelo.
  queueLimit: 10,
  lines: 1,
  // Fila de bebidas, separada (upgrades/gerador próprios no futuro). O Fogão não vale aqui.
  drinkQueueLimit: 5,
  drinkLines: 1,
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
  // Reduzido de 3 para 1,5 após o playtest (v0.2.9): times saíam quase de uma classe só.
  tagWeightBonus: 1.5,
  teamLimit: 4,
  hungryAttackPercent: -0.5,
  guaranteed: { classId: 'druida', rarity: 'comum' },
};

/**
 * Combate noturno (Bloco 4). Ver src/core/combat.ts e src/data/enemies.ts.
 * Noite 1 = 2 Esqueletos; o orçamento cresce 1 por noite; Lich na noite que libera a última
 * receita (7) e depois a cada 5 (12, 17...). A Noite acaba quando a onda inteira cai.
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
  // Mesma noite que libera a última receita (recipeUnlocks). Antes: chefe nas noites 5, 10, 15.
  firstBossNight: 7,
  bossEvery: 5,
  endNightWhenWaveCleared: true,
  maxEnemies: 8,
  victoryGold: { base: 3, perNight: 2 },
  dropChance: 0.5,
  // Registro da noite inteira (limite só de segurança para o save).
  logSize: 400,
  forms: { urso: { defense: 0.5 }, tigre: { attack: 0.5, speed: 0.2 }, bearBelow: 0.4 },
  // Antes (até a v0.2.8): noites 1, 2 e 5.
  recipeUnlocks: [
    { night: 1, recipeId: 'cerveja' },
    { night: 2, recipeId: 'salada_frutas' },
    { night: 4, recipeId: 'carne_cozida_fina' },
    { night: 7, recipeId: 'file_especiarias' },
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

/** Atendimento (v0.2.12): o taverneiro atende sozinho; cada Garçom contratado soma 1 atendente. */
export const STAFF: StaffConfig = {
  baseAttendants: 1,
  waiter: { name: 'Garçom', baseCost: 20, costMultiplier: 1.5 },
};

export const LOOP: LoopConfig = {
  tickMs: 100,
  maxDtSeconds: 1,
  maxSubstepSeconds: 0.1,
  autosaveSeconds: 10,
  transitionSeconds: 1.5,
};

export const SIMULATION: SimulationConfig = {
  clock: CLOCK,
  generators: GENERATORS,
  collection: COLLECTION,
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
  staff: STAFF,
};

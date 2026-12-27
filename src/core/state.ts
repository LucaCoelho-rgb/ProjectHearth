import {
  CLOCK,
  COMBAT,
  CUSTOMERS,
  HEROES,
  INVENTORY,
  MENU,
  STARTING_RECIPES,
  STARTING_RESOURCES,
  START_PAUSED,
} from '../data/balance';
import { createStaff, type StaffState } from './service';
import type { RecipeId } from '../data/recipes';
import { createInventory, type Inventory } from './inventory';
import { createKitchen, type KitchenState } from './kitchen';
import { createHeroes, type HeroesState } from './heroes';
import { createSeededRng, normalizeSeed } from './rng';
import { createDefense, rollWave, type DefenseState } from './combat';
import { ENEMIES } from '../data/enemies';
import { createUpgrades, type UpgradeLevels } from './upgrades';
import { createReputation, type ReputationState } from './reputation';
import { createDrinkMenu, createMenu, createTavern, type Menu, type TavernState } from './tavern';
import { STARTING_AREA, type AreaId } from '../data/areas';
import { createMeta, type MetaState } from './meta';
import { relicBonus } from './relics';
import { RELICS } from '../data/relics';

/**
 * Estado do jogo (GameState) e identificadores básicos.
 * Recursos e geradores são mapas por id (`Record<Id, …>`).
 */

/**
 * Versão atual do schema de save. Incrementar a cada mudança de forma no GameState.
 * v2 (Fase 2, Bloco 1): estoque, Caçador/Coletor com temporizadores, pausa e RNG.
 * v3 (Fase 2, Bloco 2): receitas conhecidas, cardápio, clientes e estatísticas de venda.
 * v4 (v0.2.2): fila da cozinha com tempo de preparo e contador de pratos.
 * v5 (Bloco 3): heróis (equipe, visitantes, garantia do Dia 1).
 * v6 (Bloco 4): defesa (HP da taverna, onda da noite, combate, relatório) e heróis caídos.
 * v7 (Bloco 5): upgrades da taverna e estatísticas da partida (ouro total, inimigos, recrutas).
 * v8 (v0.2.6): Regeneração e sangramento nas unidades do combate.
 * v9 (v0.2.7): herói recém-recrutado com a 1ª noite paga pela refeição da visita.
 * v10 (v0.2.7): áreas de coleta por unidade e área padrão ("Enviar todos para…").
 * v11 (v0.2.9): reputação da taverna (vendas feitas).
 * v12 (v0.2.11): Provocação do Zumbi nos combatentes.
 * v13 (v0.2.12): bebidas (fila e cardápio), atendimento por senha, Garçons e lotação.
 * v14 (preparação da Fase 3): herói sem modificadores gravados (raridade vem dos dados),
 *   com Potencial, nível e XP (neutros).
 * v15 (v0.3.0): meta-estado (prestígio, relíquias e recordes), que sobrevive ao fim da run.
 * v19 (v0.3.7): semente inicial da run (`runSeed`), para reproduzir uma partida.
 * v20 (v0.3.8): equipamentos no estoque (itens com nível, 1 por slot).
 * v21 (v0.3.9): upgrade Despensa (estoque cresce 4 slots por nível).
 * v22 (v0.3.10): equipamento nos heróis (Arma, Armadura, Acessório).
 * v23 (v0.3.11): chefes derrotados nas estatísticas da run (pontuação).
 * v30 (v0.3.26): Potencial dos heróis em Força e Constituição (HP, ATQ e DEF saem deles).
 * v31 (v0.3.28): reputação em níveis (pontos) e vendas do dia por prato (demanda).
 */
export const SCHEMA_VERSION = 31 as const;
export type SchemaVersion = typeof SCHEMA_VERSION;

/** Recursos numéricos. Ingredientes agora vivem no estoque (`inventory`). */
export const RESOURCE_IDS = ['gold'] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];

/** Geradores de coleta: Caçador e Coletor. */
export const GENERATOR_IDS = ['hunter', 'gatherer'] as const;
export type GeneratorId = (typeof GENERATOR_IDS)[number];

/** Fases do ciclo. */
export const PHASE_IDS = ['day', 'night'] as const;
export type PhaseId = (typeof PHASE_IDS)[number];

export type ResourceMap = Record<ResourceId, number>;

/** Estado de um gerador. */
export interface GeneratorState {
  /** Quantidade comprada. Sempre igual a `timers.length`. */
  owned: number;
  /** Segundos restantes da ação atual de cada unidade. */
  timers: number[];
  /** A 1ª ação (item garantido) já foi concluída. */
  firstActionDone: boolean;
  /** Área de coleta de cada unidade (mesmo tamanho de `timers`). */
  areas: AreaId[];
}

export type GeneratorMap = Record<GeneratorId, GeneratorState>;

/** Estado do relógio Dia/Noite. */
export interface ClockState {
  phase: PhaseId;
  /** Segundos restantes até a próxima troca de fase. */
  phaseRemaining: number;
  /** Contador de ciclos completos (começa em 1 no primeiro Dia). */
  dayNumber: number;
}

/** Contadores para a UI e futura pontuação. */
export interface StatsState {
  itemsCollected: number;
  /** Itens perdidos porque o estoque estava cheio. */
  itemsLost: number;
  /** Clientes que passaram pela porta (entrando ou não). */
  customersPassed: number;
  /** Clientes que entraram e comeram. */
  customersServed: number;
  /** Clientes que foram embora porque a taverna estava lotada. */
  customersTurnedAway: number;
  /** Ouro ganho com vendas. */
  goldEarned: number;
  /** Pratos que saíram da cozinha para o estoque. */
  dishesCooked: number;
  /** Todo o ouro recebido na partida (vendas, heróis, combate), não o saldo. */
  totalGold: number;
  enemiesDefeated: number;
  /** Chefes derrotados (também contam em enemiesDefeated). */
  bossesDefeated: number;
  heroesRecruited: number;
}

/** Estado completo e serializável do jogo. Deve ser JSON puro (sem classes, Map, Date). */
export interface GameState {
  schemaVersion: SchemaVersion;
  resources: ResourceMap;
  generators: GeneratorMap;
  /** Área do "Enviar todos para…": novas unidades começam nela. */
  collectionArea: AreaId;
  inventory: Inventory;
  /** Receitas que o jogador sabe cozinhar. */
  knownRecipes: RecipeId[];
  /** Cardápio de pratos (slots fixos; `null` = vazio). */
  menu: Menu;
  /** Cardápio de bebidas. */
  drinkMenu: Menu;
  /** Garçons contratados (o taverneiro atende sem custo). */
  staff: StaffState;
  /** Clientes chegando e comendo. */
  tavern: TavernState;
  /** Fila de preparo da cozinha. */
  kitchen: KitchenState;
  /** Equipe de heróis e heróis visitando a taverna. */
  heroes: HeroesState;
  /** HP da taverna, onda da próxima noite e combate em andamento. */
  defense: DefenseState;
  /** Nível de cada upgrade da taverna. */
  upgrades: UpgradeLevels;
  /** Reputação da taverna (vendas feitas). */
  reputation: ReputationState;
  clock: ClockState;
  /** Simulação parada (o Dia 1 começa pausado). */
  isPaused: boolean;
  /** Estado do RNG determinístico (uint32). */
  rngSeed: number;
  /** Semente com que a run começou (uint32): a mesma semente repete o mesmo começo de partida. */
  runSeed: number;
  stats: StatsState;
  /** Tempo de jogo simulado acumulado, em segundos (não conta pausa). */
  elapsedSeconds: number;
  /** O que sobrevive ao fim da run (prestígio, relíquias, recordes). Todo o resto é da run. */
  meta: MetaState;
}

/** Visão somente leitura que a UI recebe. */
export type GameSnapshot = Readonly<{
  [K in keyof GameState]: Readonly<GameState[K]>;
}>;

/** Semente padrão: jogos de teste são reproduzíveis. O engine sorteia uma nova por partida. */
export const DEFAULT_SEED = 0x48454152; // "HEAR"

/** Cria o estado inicial a partir do balanceamento (`src/data/balance.ts`). */
export function createInitialState(seed: number = DEFAULT_SEED, meta: MetaState = createMeta()): GameState {
  const firstPhase = CLOCK.order[0] ?? 'day';
  const runSeed = normalizeSeed(seed);
  const rng = createSeededRng(runSeed);
  const defense = createDefense(COMBAT, rollWave(1, { enemies: ENEMIES, combat: COMBAT }, rng.next));
  // Relíquias de começo de run: ouro inicial (Cofre Herdado) e slots no estoque (Baú sem Fundo).
  const startingGold = relicBonus(meta.relics, RELICS, 'startingGold');
  const extraSlots = relicBonus(meta.relics, RELICS, 'inventorySlots');
  return {
    schemaVersion: SCHEMA_VERSION,
    resources: { ...STARTING_RESOURCES, gold: STARTING_RESOURCES.gold + startingGold },
    generators: Object.fromEntries(
      GENERATOR_IDS.map((id): [GeneratorId, GeneratorState] => [
        id,
        { owned: 0, timers: [], firstActionDone: false, areas: [] },
      ]),
    ) as GeneratorMap,
    collectionArea: STARTING_AREA,
    inventory: createInventory({ ...INVENTORY, slotCount: INVENTORY.slotCount + extraSlots }),
    knownRecipes: [...STARTING_RECIPES],
    menu: createMenu(MENU),
    drinkMenu: createDrinkMenu(MENU),
    staff: createStaff(),
    tavern: createTavern(CUSTOMERS),
    kitchen: createKitchen(),
    heroes: createHeroes(HEROES),
    defense,
    upgrades: createUpgrades(),
    reputation: createReputation(),
    clock: {
      phase: firstPhase,
      phaseRemaining: CLOCK.phases[firstPhase].durationSeconds,
      dayNumber: 1,
    },
    isPaused: START_PAUSED,
    rngSeed: rng.seed(),
    runSeed,
    stats: createStats(),
    elapsedSeconds: 0,
    meta,
  };
}

export function createStats(): StatsState {
  return {
    itemsCollected: 0,
    itemsLost: 0,
    customersPassed: 0,
    customersServed: 0,
    customersTurnedAway: 0,
    goldEarned: 0,
    dishesCooked: 0,
    totalGold: 0,
    enemiesDefeated: 0,
    bossesDefeated: 0,
    heroesRecruited: 0,
  };
}

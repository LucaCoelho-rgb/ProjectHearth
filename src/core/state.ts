import { CLOCK, INVENTORY, STARTING_RESOURCES, START_PAUSED } from '../data/balance';
import { createInventory, type Inventory } from './inventory';
import { normalizeSeed } from './rng';

/**
 * Estado do jogo (GameState) e identificadores básicos.
 * Recursos e geradores são mapas por id (`Record<Id, …>`).
 */

/**
 * Versão atual do schema de save. Incrementar a cada mudança de forma no GameState.
 * v2 (Fase 2, Bloco 1): estoque, Caçador/Coletor com temporizadores, pausa e RNG.
 */
export const SCHEMA_VERSION = 2 as const;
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
}

/** Estado completo e serializável do jogo. Deve ser JSON puro (sem classes, Map, Date). */
export interface GameState {
  schemaVersion: SchemaVersion;
  resources: ResourceMap;
  generators: GeneratorMap;
  inventory: Inventory;
  clock: ClockState;
  /** Simulação parada (o Dia 1 começa pausado). */
  isPaused: boolean;
  /** Estado do RNG determinístico (uint32). */
  rngSeed: number;
  stats: StatsState;
  /** Tempo de jogo simulado acumulado, em segundos (não conta pausa). */
  elapsedSeconds: number;
}

/** Visão somente leitura que a UI recebe. */
export type GameSnapshot = Readonly<{
  [K in keyof GameState]: Readonly<GameState[K]>;
}>;

/** Semente padrão: jogos de teste são reproduzíveis. O engine sorteia uma nova por partida. */
export const DEFAULT_SEED = 0x48454152; // "HEAR"

/** Cria o estado inicial a partir do balanceamento (`src/data/balance.ts`). */
export function createInitialState(seed: number = DEFAULT_SEED): GameState {
  const firstPhase = CLOCK.order[0] ?? 'day';
  return {
    schemaVersion: SCHEMA_VERSION,
    resources: { ...STARTING_RESOURCES },
    generators: Object.fromEntries(
      GENERATOR_IDS.map((id): [GeneratorId, GeneratorState] => [
        id,
        { owned: 0, timers: [], firstActionDone: false },
      ]),
    ) as GeneratorMap,
    inventory: createInventory(INVENTORY),
    clock: {
      phase: firstPhase,
      phaseRemaining: CLOCK.phases[firstPhase].durationSeconds,
      dayNumber: 1,
    },
    isPaused: START_PAUSED,
    rngSeed: normalizeSeed(seed),
    stats: { itemsCollected: 0, itemsLost: 0 },
    elapsedSeconds: 0,
  };
}

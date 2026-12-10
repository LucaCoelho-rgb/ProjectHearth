import { CLOCK, STARTING_RESOURCES } from '../data/balance';

/**
 * Estado do jogo (GameState) e identificadores básicos.
 *
 * Recursos e geradores são mapas por id (`Record<Id, …>`), não campos fixos,
 * para que receitas, encontros noturnos etc. (Fases 2–4) entrem sem refatoração.
 */

/** Versão atual do schema de save. Incrementar a cada mudança de forma no GameState. */
export const SCHEMA_VERSION = 1 as const;
export type SchemaVersion = typeof SCHEMA_VERSION;

/** Recursos da Fase 1. */
export const RESOURCE_IDS = ['ingredients', 'gold'] as const;
export type ResourceId = (typeof RESOURCE_IDS)[number];

/** Geradores da Fase 1: Caçador e Garçom. */
export const GENERATOR_IDS = ['hunter', 'waiter'] as const;
export type GeneratorId = (typeof GENERATOR_IDS)[number];

/** Fases do ciclo. */
export const PHASE_IDS = ['day', 'night'] as const;
export type PhaseId = (typeof PHASE_IDS)[number];

/** Quantidade de cada recurso. */
export type ResourceMap = Record<ResourceId, number>;

/** Estado mutável de um gerador. */
export interface GeneratorState {
  /** Quantidade comprada. */
  owned: number;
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

/** Estado completo e serializável do jogo. Deve ser JSON puro (sem classes, Map, Date). */
export interface GameState {
  schemaVersion: SchemaVersion;
  resources: ResourceMap;
  generators: GeneratorMap;
  clock: ClockState;
  /** Tempo de jogo simulado acumulado, em segundos. */
  elapsedSeconds: number;
}

/** Visão somente leitura que a UI recebe. */
export type GameSnapshot = Readonly<{
  [K in keyof GameState]: Readonly<GameState[K]>;
}>;

/** Cria o estado inicial a partir do balanceamento (`src/data/balance.ts`). */
export function createInitialState(): GameState {
  const firstPhase = CLOCK.order[0] ?? 'day';
  return {
    schemaVersion: SCHEMA_VERSION,
    resources: { ...STARTING_RESOURCES },
    generators: Object.fromEntries(GENERATOR_IDS.map((id) => [id, { owned: 0 }])) as GeneratorMap,
    clock: {
      phase: firstPhase,
      phaseRemaining: CLOCK.phases[firstPhase].durationSeconds,
      dayNumber: 1,
    },
    elapsedSeconds: 0,
  };
}

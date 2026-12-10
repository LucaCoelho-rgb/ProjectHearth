/**
 * Loop temporal. `step` é a função pura de simulação; o engine só mede tempo real
 * (performance.now) e chama `step`.
 */
import type { EngineCommand, GameAction } from './actions';
import type { ClockConfig } from './clock';
import type { GeneratorConfigMap } from './generators';
import type { GameSnapshot, GameState } from './state';
import type { ExportString, LoadResult, SaveStorage } from './save';

/** Tudo que a simulação precisa de configuração (montado a partir de `src/data`). */
export interface SimulationConfig {
  clock: ClockConfig;
  generators: GeneratorConfigMap;
}

export interface LoopConfig {
  /** Intervalo do tick em ms (100 na Fase 1). */
  tickMs: number;
  /** dt máximo aceito por tick, em segundos; o excesso é descartado (troca de aba). */
  maxDtSeconds: number;
  /** Tamanho máximo de cada sub-passo de simulação, em segundos. */
  maxSubstepSeconds: number;
  /** Intervalo de autosave em segundos. */
  autosaveSeconds: number;
}

/**
 * Avança a simulação em `dtSeconds`. Pura e determinística.
 * Divide o passo nas fronteiras de fase; Caçador produz antes do Garçom converter.
 */
export function step(state: GameState, dtSeconds: number, config: SimulationConfig): GameState {
  void state;
  void dtSeconds;
  void config;
  throw new Error('Not implemented: step');
}

/** Fonte de tempo em ms (performance.now em produção, falsa nos testes). */
export type TimeSource = () => number;

export type EngineListener = (snapshot: GameSnapshot) => void;

export type EngineCommandResult =
  | { type: 'saved'; savedAt: number }
  | { type: 'exported'; payload: ExportString }
  | { type: 'imported'; result: LoadResult };

/** Engine: dono do estado vivo, do timer e da persistência. */
export interface GameEngine {
  start(): void;
  stop(): void;
  getSnapshot(): GameSnapshot;
  subscribe(listener: EngineListener): () => void;
  dispatch(action: GameAction): void;
  command(command: EngineCommand): EngineCommandResult;
}

export interface EngineOptions {
  simulation: SimulationConfig;
  loop: LoopConfig;
  storage: SaveStorage;
  now?: TimeSource;
}

export function createEngine(options: EngineOptions): GameEngine {
  void options;
  throw new Error('Not implemented: createEngine');
}

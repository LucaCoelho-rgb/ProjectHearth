/**
 * Loop temporal. `step` é a função pura de simulação; o engine só mede tempo real
 * (performance.now) e chama `step`.
 */
import { applyAction, type EngineCommand, type GameAction } from './actions';
import { advanceClock, type ClockConfig } from './clock';
import { applyCollection, type GeneratorConfigMap } from './generators';
import type { InventoryConfig } from './inventory';
import { createSeededRng } from './rng';
import { createInitialState, type GameSnapshot, type GameState } from './state';
import type { ItemDef, ItemId } from '../data/items';
import type { RarityDef, RarityId } from '../data/rarities';
import {
  SAVE_STORAGE_KEY,
  createSaveFile,
  decodeExport,
  deserialize,
  encodeExport,
  serialize,
  type ExportString,
  type LoadResult,
  type SaveStorage,
} from './save';

/** Tudo que a simulação precisa de configuração (montado a partir de `src/data`). */
export interface SimulationConfig {
  clock: ClockConfig;
  generators: GeneratorConfigMap;
  inventory: InventoryConfig;
  items: Record<ItemId, ItemDef>;
  rarities: Record<RarityId, RarityDef>;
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
 * Avança a simulação em `dtSeconds`. Pura e determinística (o RNG vem de `state.rngSeed`).
 * Pausado, não faz nada. Divide o passo nas fronteiras de fase; a coleta só corre no Dia.
 */
export function step(state: GameState, dtSeconds: number, config: SimulationConfig): GameState {
  if (!(dtSeconds > 0) || state.isPaused) return state;

  const rng = createSeededRng(state.rngSeed);
  let clock = state.clock;
  let collection = {
    generators: state.generators,
    inventory: state.inventory,
    itemsCollected: state.stats.itemsCollected,
    itemsLost: state.stats.itemsLost,
  };
  let remaining = dtSeconds;
  // Limite de segurança: cada volta consome até a próxima fronteira de fase.
  for (let guard = 0; remaining > 1e-9 && guard < 10_000; guard++) {
    const phase = clock.phase;
    const advanced = advanceClock(clock, remaining, config.clock);
    collection = applyCollection(collection, phase, advanced.consumedSeconds, config, rng.next);
    clock = advanced.clock;
    remaining -= advanced.consumedSeconds;
  }

  return {
    ...state,
    generators: collection.generators,
    inventory: collection.inventory,
    stats: { itemsCollected: collection.itemsCollected, itemsLost: collection.itemsLost },
    clock,
    rngSeed: rng.seed(),
    elapsedSeconds: state.elapsedSeconds + dtSeconds,
  };
}

/**
 * Avança a simulação a partir de um dt real medido: limita o dt (troca de aba)
 * e o quebra em sub-passos, chamando `step` para cada um.
 */
export function advance(
  state: GameState,
  rawDtSeconds: number,
  simulation: SimulationConfig,
  loop: Pick<LoopConfig, 'maxDtSeconds' | 'maxSubstepSeconds'>,
): GameState {
  let remaining = Math.min(Math.max(0, rawDtSeconds), loop.maxDtSeconds);
  let next = state;
  while (remaining > 1e-9) {
    const dt = Math.min(remaining, loop.maxSubstepSeconds);
    next = step(next, dt, simulation);
    remaining -= dt;
  }
  return next;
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
  /** Relógio monotônico em ms para medir dt (padrão: performance.now). */
  now?: TimeSource;
  /** Relógio de parede em ms para carimbar saves (padrão: Date.now). */
  wallClock?: TimeSource;
  /** Semente de uma partida nova (padrão: aleatória). */
  newSeed?: () => number;
}

export function createEngine(options: EngineOptions): GameEngine {
  const { simulation, loop, storage } = options;
  const now = options.now ?? (() => performance.now());
  const wallClock = options.wallClock ?? (() => Date.now());
  const newSeed = options.newSeed ?? (() => Math.floor(Math.random() * 2 ** 32));

  // Save ausente, corrompido ou de versão antiga (Fase 1) vira partida nova, sem aviso.
  let state: GameState = loadFromStorage(storage) ?? createInitialState(newSeed());
  const listeners = new Set<EngineListener>();
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastTime = 0;
  let sinceAutosave = 0;

  const notify = () => {
    for (const listener of listeners) listener(state);
  };

  const save = (): number => {
    const savedAt = wallClock();
    storage.write(SAVE_STORAGE_KEY, serialize(state, savedAt));
    sinceAutosave = 0;
    return savedAt;
  };

  const tick = () => {
    const t = now();
    const rawDt = (t - lastTime) / 1000;
    lastTime = t;
    state = advance(state, rawDt, simulation, loop);
    sinceAutosave += Math.min(Math.max(0, rawDt), loop.maxDtSeconds);
    if (sinceAutosave + 1e-9 >= loop.autosaveSeconds) save();
    notify();
  };

  return {
    start() {
      if (timer !== null) return;
      lastTime = now();
      timer = setInterval(tick, loop.tickMs);
    },
    stop() {
      if (timer === null) return;
      clearInterval(timer);
      timer = null;
      save();
    },
    getSnapshot: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    dispatch(action) {
      const result = applyAction(state, action, simulation);
      if (!result.ok) return;
      state = result.state;
      if (action.type === 'hardReset') {
        storage.remove(SAVE_STORAGE_KEY);
        save();
      }
      notify();
    },
    command(command): EngineCommandResult {
      switch (command.type) {
        case 'saveNow':
          return { type: 'saved', savedAt: save() };
        case 'exportSave':
          return { type: 'exported', payload: encodeExport(createSaveFile(state, wallClock())) };
        case 'importSave': {
          const result = decodeExport(command.payload);
          if (result.ok) {
            state = result.save.state;
            save();
            notify();
          }
          return { type: 'imported', result };
        }
      }
    },
  };
}

/** Lê o save do armazenamento; save ausente, corrompido ou antigo vira `null` (começa do zero). */
export function loadFromStorage(storage: SaveStorage): GameState | null {
  const raw = storage.read(SAVE_STORAGE_KEY);
  if (raw === null) return null;
  const result: LoadResult = deserialize(raw);
  return result.ok ? result.save.state : null;
}

/**
 * Engine: dono do estado vivo, do timer, da persistência e das pausas da UI (menu e
 * aviso de transição). Mede tempo real e chama `advance`; a simulação fica em `loop.ts`.
 */
import { applyAction, type EngineCommand, type GameAction } from './actions';
import { isPhaseAdvance } from './clock';
import { EPS } from './guards';
import { advance, type LoopConfig, type SimulationConfig } from './loop';
import {
  SAVE_BACKUP_KEY,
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
import { createInitialState, type GameSnapshot, type GameState } from './state';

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
  /** Há um save guardado que não abriu (ver `restoreBackup`). */
  hasBackup(): boolean;
  /**
   * Segura (ou solta) o tempo por um motivo da UI, como o menu inicial aberto. Enquanto
   * houver algum motivo ativo, o tempo real não entra na simulação nem no autosave.
   */
  setHold(reason: string, held: boolean): void;
  /** Velocidade do tempo de jogo (1 = normal; o painel de debug usa 2, 4 e 10). */
  setSpeed(multiplier: number): void;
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

  let state: GameState = loadFromStorage(storage) ?? createInitialState(newSeed());
  const listeners = new Set<EngineListener>();
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastTime = 0;
  let sinceAutosave = 0;
  const holds = new Set<string>();
  let speed = 1;
  /** Até quando (em `now()`) o jogo fica parado no aviso de transição de fase. */
  let transitionUntil = -Infinity;

  /** Começa o aviso de transição se o estado acabou de virar de fase. */
  const holdOnPhaseAdvance = (before: GameState, t: number) => {
    if (loop.transitionSeconds > 0 && isPhaseAdvance(before.clock, state.clock))
      transitionUntil = t + loop.transitionSeconds * 1000;
  };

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
    // Menu aberto ou aviso de transição na tela: o tempo real passa sem virar tempo de jogo.
    if (holds.size > 0 || t < transitionUntil) return;
    const before = state;
    // Com velocidade, o teto de dt por tick sobe junto, para o tempo extra não se perder.
    const dt = speed === 1 ? rawDt : Math.min(Math.max(0, rawDt), loop.maxDtSeconds) * speed;
    const tickLoop = speed === 1 ? loop : { ...loop, maxDtSeconds: loop.maxDtSeconds * speed };
    state = advance(state, dt, simulation, tickLoop, { stopAtPhaseChange: loop.transitionSeconds > 0 });
    holdOnPhaseAdvance(before, t);
    sinceAutosave += Math.min(Math.max(0, rawDt), loop.maxDtSeconds);
    if (sinceAutosave + EPS >= loop.autosaveSeconds) save();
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
      const before = state;
      state = result.state;
      holdOnPhaseAdvance(before, now()); // botões de pular também mostram a transição
      if (action.type === 'hardReset' || action.type === 'newRun') {
        storage.remove(SAVE_STORAGE_KEY);
        if (action.type === 'hardReset') storage.remove(SAVE_BACKUP_KEY);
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
        case 'importSave':
        case 'restoreBackup': {
          const result =
            command.type === 'importSave'
              ? decodeExport(command.payload)
              : deserialize(storage.read(SAVE_BACKUP_KEY) ?? '');
          if (result.ok) {
            state = result.save.state;
            save();
            if (command.type === 'restoreBackup') storage.remove(SAVE_BACKUP_KEY);
            notify();
          }
          return { type: 'imported', result };
        }
      }
    },
    hasBackup: () => storage.read(SAVE_BACKUP_KEY) !== null,
    setHold(reason, held) {
      if (held) holds.add(reason);
      else holds.delete(reason);
    },
    setSpeed(multiplier) {
      speed = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;
    },
  };
}

/** Lê o save do armazenamento. Se ele não abre, guarda uma cópia e devolve `null` (começa do zero). */
export function loadFromStorage(storage: SaveStorage): GameState | null {
  const raw = storage.read(SAVE_STORAGE_KEY);
  if (!raw) return null;
  const result: LoadResult = deserialize(raw);
  if (result.ok) return result.save.state;
  // Se a cópia falhar, o erro sobe de propósito: melhor não abrir o jogo do que apagar o save.
  storage.write(SAVE_BACKUP_KEY, raw);
  return null;
}

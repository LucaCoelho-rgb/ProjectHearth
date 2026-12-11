/**
 * Loop temporal. `step` é a função pura de simulação; o engine só mede tempo real
 * (performance.now) e chama `step`.
 */
import type { AreaDef, AreaId } from '../data/areas';
import { applyAction, type EngineCommand, type GameAction } from './actions';
import { advanceClock, type ClockConfig } from './clock';
import {
  completeCollection,
  elapseCollection,
  nextCollection,
  type GeneratorConfigMap,
} from './generators';
import type { InventoryConfig } from './inventory';
import { createSeededRng, type Rng } from './rng';
import { createInitialState, type GameSnapshot, type GameState, type PhaseId } from './state';
import { deliverReady, elapseKitchen, type CookingConfig } from './kitchen';
import type { ScarcityConfig } from './scarcity';
import type { HeroTables } from './heroes';
import { elapseHeroes, nextHeroEvent, resolveHeroEvent, seatHeroes } from './heroVisits';
import { onPhaseStart } from './phases';
import { elapseCombat, nextCombatEvent, resolveCombatEvent, type CombatConfig } from './combat';
import type { EnemyDef, EnemyId } from '../data/enemies';
import type { UpgradeDef, UpgradeId } from '../data/upgrades';
import { effectiveConfig, penalizedPrice, type TavernUpgradeConfig } from './upgrades';
import { resolveArrival, type CustomerConfig, type MenuConfig } from './tavern';
import type { ItemDef, ItemId, TagId } from '../data/items';
import type { RarityDef, RarityId } from '../data/rarities';
import type { RecipeDef, RecipeId } from '../data/recipes';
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
export interface SimulationConfig extends Omit<HeroTables, 'rarities' | 'recipes' | 'items'> {
  clock: ClockConfig;
  generators: GeneratorConfigMap;
  areas: Record<AreaId, AreaDef>;
  inventory: InventoryConfig;
  items: Record<ItemId, ItemDef>;
  tags: Record<TagId, { id: TagId; name: string }>;
  rarities: Record<RarityId, RarityDef>;
  recipes: Record<RecipeId, RecipeDef>;
  menu: MenuConfig;
  customers: CustomerConfig;
  cooking: CookingConfig;
  scarcity: ScarcityConfig;
  combat: CombatConfig;
  upgrades: Record<UpgradeId, UpgradeDef>;
  tavern: TavernUpgradeConfig;
  enemies: Record<EnemyId, EnemyDef>;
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
 * Pausado, não faz nada. Divide o passo nas fronteiras de fase; dentro de cada fase os
 * eventos (entregas de coleta, chegada de cliente, fim de refeição) são resolvidos em
 * ordem cronológica, então o resultado não depende do tamanho do passo.
 */
export function step(state: GameState, dtSeconds: number, config: SimulationConfig): GameState {
  if (!(dtSeconds > 0) || state.isPaused || state.defense.defeated) return state;

  const rng = createSeededRng(state.rngSeed);
  let s = state;
  let remaining = dtSeconds;
  // Limite de segurança: cada volta consome até a próxima fronteira de fase.
  for (let guard = 0; remaining > 1e-9 && guard < 10_000; guard++) {
    const advanced = advanceClock(s.clock, remaining, config.clock);
    s = simulatePhase(s, s.clock.phase, advanced.consumedSeconds, config, rng.next);
    if (s.defense.defeated) break;
    s = { ...s, clock: advanced.clock };
    if (advanced.phaseChanged) s = onPhaseStart(s, advanced.clock.phase, config, rng.next);
    remaining -= advanced.consumedSeconds;
  }

  return { ...s, rngSeed: rng.seed(), elapsedSeconds: state.elapsedSeconds + dtSeconds };
}

type EventKind = 'diner' | 'kitchen' | 'hero' | 'collection' | 'customer' | 'heroArrival' | 'combat';

/** Simula `dt` segundos dentro de uma única fase, evento a evento. */
function simulatePhase(
  state: GameState,
  phase: PhaseId,
  dt: number,
  baseConfig: SimulationConfig,
  rng: Rng,
): GameState {
  // Upgrades (Garçom) e penalidade por dano mexem em tempos e chances; HP da taverna e
  // upgrades não mudam de Dia, quando essas regras valem.
  const config = effectiveConfig(baseConfig, state);
  const customersActive = phase === 'day';
  let s = seatHeroes(deliver(state, config), config);
  let left = dt;

  for (let guard = 0; guard < 100_000; guard++) {
    // Próximo evento. Empates: refeição termina, prato fica pronto, coleta, cliente chega.
    const collection = nextCollection(s.generators, phase, config.generators);
    let diner = -1;
    s.tavern.diners.forEach((d, i) => {
      if (diner < 0 || d.remaining < s.tavern.diners[diner]!.remaining - 1e-9) diner = i;
    });
    const candidates: { kind: EventKind; t: number }[] = [];
    if (diner >= 0) candidates.push({ kind: 'diner', t: s.tavern.diners[diner]!.remaining });
    const cooking = s.kitchen.queue[0];
    // Prato pronto esperando espaço (remaining 0) não gera evento: sai quando abrir espaço.
    if (cooking && cooking.remaining > 1e-9) candidates.push({ kind: 'kitchen', t: cooking.remaining });
    if (collection) candidates.push({ kind: 'collection', t: collection.t });
    if (customersActive) candidates.push({ kind: 'customer', t: s.tavern.nextCustomerIn });
    const heroEvent = nextHeroEvent(s.heroes);
    if (heroEvent) candidates.push({ kind: 'hero', t: heroEvent.t });
    if (customersActive) candidates.push({ kind: 'heroArrival', t: s.heroes.nextHeroIn });
    const combat = nextCombatEvent(s.defense.combat, config);
    if (combat !== null) candidates.push({ kind: 'combat', t: combat });
    let next: { kind: EventKind; t: number } | null = null;
    for (const c of candidates) if (next === null || c.t < next.t - 1e-9) next = c;

    if (next === null || next.t > left + 1e-9) {
      return deliver(elapse(s, phase, left, customersActive, config), config);
    }
    const t = Math.max(0, next.t);
    s = elapse(s, phase, t, customersActive, config);
    left -= t;

    if (next.kind === 'diner') {
      const done = s.tavern.diners[diner]!;
      // Taverna danificada vende por menos.
      const paid = penalizedPrice(done.price, s.defense, config.tavern);
      s = {
        ...s,
        resources: { ...s.resources, gold: s.resources.gold + paid },
        tavern: { ...s.tavern, diners: s.tavern.diners.filter((_, i) => i !== diner) },
        stats: {
          ...s.stats,
          customersServed: s.stats.customersServed + 1,
          goldEarned: s.stats.goldEarned + paid,
          totalGold: s.stats.totalGold + paid,
        },
      };
    } else if (next.kind === 'hero' || next.kind === 'heroArrival') {
      s = resolveHeroEvent(s, next.kind === 'heroArrival' ? 'arrival' : heroEvent!.index, config, rng);
    } else if (next.kind === 'combat') {
      s = resolveCombatEvent(s, config, rng);
      if (s.defense.defeated) return s;
    } else if (next.kind === 'kitchen') {
      // O tempo já zerou o pedido; a entrega acontece logo abaixo.
    } else if (next.kind === 'collection' && collection) {
      const c = completeCollection(
        {
          generators: s.generators,
          inventory: s.inventory,
          itemsCollected: s.stats.itemsCollected,
          itemsLost: s.stats.itemsLost,
        },
        collection.id,
        collection.index,
        config,
        rng,
      );
      s = {
        ...s,
        generators: c.generators,
        inventory: c.inventory,
        stats: { ...s.stats, itemsCollected: c.itemsCollected, itemsLost: c.itemsLost },
      };
    } else {
      const arrival = resolveArrival(s.inventory, s.menu, config, rng);
      s = {
        ...s,
        inventory: arrival.inventory,
        tavern: {
          nextCustomerIn: config.customers.arrivalSeconds,
          diners: arrival.diner ? [...s.tavern.diners, arrival.diner] : s.tavern.diners,
        },
        stats: { ...s.stats, customersPassed: s.stats.customersPassed + 1 },
      };
    }
    // Qualquer evento pode liberar espaço ou trazer prato: tenta entregar e servir heróis.
    s = seatHeroes(deliver(s, config), config);
  }
  return s;
}

/** Entrega no estoque os pratos prontos que couberem. */
function deliver(s: GameState, config: SimulationConfig): GameState {
  const r = deliverReady(s.inventory, s.kitchen, config);
  if (r.delivered === 0) return s;
  return {
    ...s,
    inventory: r.inventory,
    kitchen: r.kitchen,
    stats: { ...s.stats, dishesCooked: s.stats.dishesCooked + r.delivered },
  };
}

/** Desconta `t` segundos de todos os temporizadores ativos. */
function elapse(
  s: GameState,
  phase: PhaseId,
  t: number,
  customersActive: boolean,
  config: SimulationConfig,
): GameState {
  if (!(t > 0)) return s;
  return {
    ...s,
    kitchen: elapseKitchen(s.kitchen, t),
    heroes: elapseHeroes(s.heroes, t, customersActive),
    defense: s.defense.combat ? { ...s.defense, combat: elapseCombat(s.defense.combat, t, config) } : s.defense,
    generators: elapseCollection(s.generators, phase, t, config.generators),
    tavern: {
      nextCustomerIn: customersActive
        ? Math.max(0, s.tavern.nextCustomerIn - t)
        : s.tavern.nextCustomerIn,
      diners: s.tavern.diners.map((d) => ({ ...d, remaining: Math.max(0, d.remaining - t) })),
    },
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

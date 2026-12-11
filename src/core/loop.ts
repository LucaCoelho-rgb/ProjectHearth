/**
 * Loop temporal. `step` é a função pura de simulação; o engine só mede tempo real
 * (performance.now) e chama `step`.
 */
import type { AreaDef, AreaId } from '../data/areas';
import { applyAction, type EngineCommand, type GameAction } from './actions';
import { advanceClock, skipToDay, type ClockConfig } from './clock';
import {
  completeCollection,
  elapseCollection,
  nextCollection,
  type CollectionRules,
  type GeneratorConfigMap,
} from './generators';
import type { InventoryConfig } from './inventory';
import { createSeededRng, type Rng } from './rng';
import { createInitialState, type GameSnapshot, type GameState, type GeneratorId, type PhaseId } from './state';
import { deliverReady, elapseKitchen, type CookingConfig } from './kitchen';
import type { ScarcityConfig } from './scarcity';
import type { HeroTables } from './heroes';
import { elapseHeroes, nextHeroEvent, resolveHeroEvent, seatHeroes } from './heroVisits';
import { onPhaseStart } from './phases';
import { recordSale } from './reputation';
import { EPS, LOOP_GUARDS, guardExceeded } from './guards';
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
  collection: CollectionRules;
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
  // Cada volta consome até a próxima fronteira de fase.
  for (let guard = 0; remaining > EPS; guard++) {
    if (guard >= LOOP_GUARDS.phasesPerStep) {
      s = guardExceeded('step', LOOP_GUARDS.phasesPerStep, s);
      break;
    }
    const advanced = advanceClock(s.clock, remaining, config.clock);
    const sim = simulatePhase(s, s.clock.phase, advanced.consumedSeconds, config, rng.next);
    s = sim.state;
    if (s.defense.defeated) break;
    if (sim.waveCleared) {
      // Onda inteira derrotada: a Noite acaba aqui e o Dia começa (como "Pular para o Dia").
      s = { ...s, clock: skipToDay(s.clock, config.clock) ?? advanced.clock };
      s = onPhaseStart(s, 'day', config, rng.next);
      remaining -= sim.consumed;
      continue;
    }
    s = { ...s, clock: advanced.clock };
    if (advanced.phaseChanged) s = onPhaseStart(s, advanced.clock.phase, config, rng.next);
    remaining -= advanced.consumedSeconds;
  }

  return { ...s, rngSeed: rng.seed(), elapsedSeconds: state.elapsedSeconds + dtSeconds };
}

/** Próximo evento de uma fase: quando acontece e como resolvê-lo. */
interface PhaseEvent {
  t: number;
  resolve: (s: GameState) => GameState;
}

/**
 * Lista os próximos eventos possíveis, na ordem de desempate (empates: refeição termina,
 * prato fica pronto, coleta, cliente chega, herói, combate).
 */
function upcomingEvents(s: GameState, phase: PhaseId, config: SimulationConfig, rng: Rng): PhaseEvent[] {
  const events: PhaseEvent[] = [];
  const day = phase === 'day';

  const diner = firstDiner(s);
  if (diner >= 0) events.push({ t: s.tavern.diners[diner]!.remaining, resolve: (x) => finishMeal(x, diner, config) });

  // Prato pronto esperando espaço (remaining 0) não gera evento: sai quando abrir espaço.
  // A entrega em si acontece depois de cada evento, em `deliver`.
  const cooking = s.kitchen.queue[0];
  if (cooking && cooking.remaining > EPS) events.push({ t: cooking.remaining, resolve: (x) => x });

  const collection = nextCollection(s.generators, phase, config.generators);
  if (collection)
    events.push({ t: collection.t, resolve: (x) => collect(x, collection.id, collection.index, config, rng) });

  if (day) events.push({ t: s.tavern.nextCustomerIn, resolve: (x) => customerArrives(x, config, rng) });

  const hero = nextHeroEvent(s.heroes);
  if (hero) events.push({ t: hero.t, resolve: (x) => resolveHeroEvent(x, hero.index, config, rng) });
  if (day) events.push({ t: s.heroes.nextHeroIn, resolve: (x) => resolveHeroEvent(x, 'arrival', config, rng) });

  const combat = nextCombatEvent(s.defense.combat, config);
  if (combat !== null) events.push({ t: combat, resolve: (x) => resolveCombatEvent(x, config, rng) });

  return events;
}

/** Resultado de simular um trecho de fase. */
interface PhaseResult {
  state: GameState;
  /** Segundos simulados (menos que o pedido se a onda acabou antes). */
  consumed: number;
  /** A onda da noite acabou: o `step` encerra a Noite neste ponto. */
  waveCleared: boolean;
}

/** A Noite acaba antes do teto: combate em andamento sem inimigos de pé nem por entrar. */
function nightOver(s: GameState, phase: PhaseId, config: SimulationConfig): boolean {
  const c = s.defense.combat;
  return (
    phase === 'night' &&
    config.combat.endNightWhenWaveCleared &&
    c !== null &&
    c.enemies.length === 0 &&
    c.pending.length === 0
  );
}

/** Simula `dt` segundos dentro de uma única fase, evento a evento. */
function simulatePhase(
  state: GameState,
  phase: PhaseId,
  dt: number,
  baseConfig: SimulationConfig,
  rng: Rng,
): PhaseResult {
  // Upgrades (Garçom) e penalidade por dano mexem em tempos e chances; HP da taverna e
  // upgrades não mudam de Dia, quando essas regras valem.
  const config = effectiveConfig(baseConfig, state);
  const customersActive = phase === 'day';
  let s = seatHeroes(deliver(state, config), config);
  let left = dt;
  const done = (x: GameState, waveCleared = false): PhaseResult => ({ state: x, consumed: dt - left, waveCleared });
  if (nightOver(s, phase, config)) return done(s, true);

  for (let guard = 0; guard < LOOP_GUARDS.eventsPerPhaseStep; guard++) {
    let next: PhaseEvent | null = null;
    for (const e of upcomingEvents(s, phase, config, rng)) if (next === null || e.t < next.t - EPS) next = e;

    if (next === null || next.t > left + EPS) {
      const end = deliver(elapse(s, phase, left, customersActive, config), config);
      left = 0;
      return done(end);
    }
    const t = Math.max(0, next.t);
    s = next.resolve(elapse(s, phase, t, customersActive, config));
    left -= t;
    if (s.defense.defeated) return done(s);
    // Qualquer evento pode liberar espaço ou trazer prato: tenta entregar e servir heróis.
    s = seatHeroes(deliver(s, config), config);
    if (nightOver(s, phase, config)) return done(s, true);
  }
  return done(guardExceeded('simulatePhase', LOOP_GUARDS.eventsPerPhaseStep, s));
}

/** Índice do cliente que termina de comer primeiro (-1 sem clientes). */
function firstDiner(s: GameState): number {
  let best = -1;
  s.tavern.diners.forEach((d, i) => {
    if (best < 0 || d.remaining < s.tavern.diners[best]!.remaining - EPS) best = i;
  });
  return best;
}

/** Cliente termina a refeição e paga (menos, se a taverna estiver danificada). */
function finishMeal(s: GameState, index: number, config: SimulationConfig): GameState {
  const paid = penalizedPrice(s.tavern.diners[index]!.price, s.defense, config.tavern);
  return {
    ...s,
    resources: { ...s.resources, gold: s.resources.gold + paid },
    tavern: { ...s.tavern, diners: s.tavern.diners.filter((_, i) => i !== index) },
    reputation: recordSale(s.reputation),
    stats: {
      ...s.stats,
      customersServed: s.stats.customersServed + 1,
      goldEarned: s.stats.goldEarned + paid,
      totalGold: s.stats.totalGold + paid,
    },
  };
}

/** Uma unidade de coleta entrega o que trouxe (item perdido se o estoque estiver cheio). */
function collect(s: GameState, id: GeneratorId, index: number, config: SimulationConfig, rng: Rng): GameState {
  const c = completeCollection(
    {
      generators: s.generators,
      knownRecipes: s.knownRecipes,
      inventory: s.inventory,
      itemsCollected: s.stats.itemsCollected,
      itemsLost: s.stats.itemsLost,
    },
    id,
    index,
    config,
    rng,
  );
  return {
    ...s,
    generators: c.generators,
    inventory: c.inventory,
    stats: { ...s.stats, itemsCollected: c.itemsCollected, itemsLost: c.itemsLost },
  };
}

/** Um cliente passa na porta: entra (e senta) ou vai embora. */
function customerArrives(s: GameState, config: SimulationConfig, rng: Rng): GameState {
  const arrival = resolveArrival(s.inventory, s.menu, config, rng);
  return {
    ...s,
    inventory: arrival.inventory,
    tavern: {
      nextCustomerIn: config.customers.arrivalSeconds,
      diners: arrival.diner ? [...s.tavern.diners, arrival.diner] : s.tavern.diners,
    },
    stats: { ...s.stats, customersPassed: s.stats.customersPassed + 1 },
  };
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
      nextCustomerIn: customersActive ? Math.max(0, s.tavern.nextCustomerIn - t) : s.tavern.nextCustomerIn,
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
  while (remaining > EPS) {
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

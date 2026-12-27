/**
 * Loop temporal. `step` é a função pura de simulação; o engine (`engine.ts`) só mede
 * tempo real (performance.now) e chama `advance`.
 */
import type { AreaDef, AreaId } from '../data/areas';
import { advanceClock, isPhaseAdvance, skipToDay, type ClockConfig } from './clock';
import {
  completeCollection,
  elapseCollection,
  nextCollection,
  type CollectionRules,
  type GeneratorConfigMap,
} from './generators';
import type { InventoryConfig } from './inventory';
import { createSeededRng, type Rng } from './rng';
import { type GameState, type GeneratorId, type PhaseId } from './state';
import { deliverReady, elapseKitchen, nextKitchenEvent, type CookingConfig } from './kitchen';
import type { ScarcityConfig } from './scarcity';
import type { HeroTables } from './heroes';
import { elapseHeroes, nextHeroEvent, resolveHeroEvent, seatHeroes } from './heroes';
import { onPhaseStart } from './phases';
import { EPS, LOOP_GUARDS, guardExceeded } from './guards';
import { elapseCombat, nextCombatEvent, resolveCombatEvent, waveCleared, type CombatConfig } from './combat';
import type { EnemyDef, EnemyId } from '../data/enemies';
import type { UpgradeDef, UpgradeId } from '../data/upgrades';
import { effectiveConfig, type TavernUpgradeConfig } from './upgrades';
import { relicConfig } from './relics';
import type { ReputationConfig } from './reputation';
import type { CustomerConfig, MenuConfig } from './tavern';
import type { StaffConfig } from './service';
import type { PrestigeConfig, ScoreConfig } from './score';
import type { RelicDef, RelicId } from '../data/relics';
import { customerArrives, elapseTavern, nextDinerEvent, resolveDinerEvent, servingNow } from './tavernFlow';
import type { ItemDef, ItemId, TagId } from '../data/items';
import type { RarityDef, RarityId } from '../data/rarities';
import type { RecipeDef, RecipeId } from '../data/recipes';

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
  reputation: ReputationConfig;
  cooking: CookingConfig;
  scarcity: ScarcityConfig;
  combat: CombatConfig;
  upgrades: Record<UpgradeId, UpgradeDef>;
  tavern: TavernUpgradeConfig;
  staff: StaffConfig;
  score: ScoreConfig;
  prestige: PrestigeConfig;
  relics: Record<RelicId, RelicDef>;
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
  /** Segundos de tempo real em que o jogo fica parado na virada de fase (aviso de transição). */
  transitionSeconds: number;
}

export interface StepOptions {
  /** Para logo depois de uma virada de fase; o resto do dt é descartado (aviso de transição). */
  stopAtPhaseChange?: boolean;
}

/**
 * Avança a simulação em `dtSeconds`. Pura e determinística (o RNG vem de `state.rngSeed`).
 * Pausado, não faz nada. Divide o passo nas fronteiras de fase; dentro de cada fase os
 * eventos (entregas de coleta, chegada de cliente, fim de refeição) são resolvidos em
 * ordem cronológica, então o resultado não depende do tamanho do passo.
 */
export function step(
  state: GameState,
  dtSeconds: number,
  baseConfig: SimulationConfig,
  options: StepOptions = {},
): GameState {
  if (!(dtSeconds > 0) || state.isPaused || state.defense.defeated) return state;
  // Relíquias (XP, stats dos heróis, ouro das vendas) não mudam durante a run.
  const config = relicConfig(baseConfig, state.meta.relics);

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
      if (options.stopAtPhaseChange) break;
      continue;
    }
    s = { ...s, clock: advanced.clock };
    remaining -= advanced.consumedSeconds;
    if (advanced.phaseChanged) {
      s = onPhaseStart(s, advanced.clock.phase, config, rng.next);
      if (options.stopAtPhaseChange) break;
    }
  }

  // Com `stopAtPhaseChange`, o tempo que sobrou depois da virada não aconteceu.
  const simulated = options.stopAtPhaseChange ? dtSeconds - Math.max(0, remaining) : dtSeconds;
  return { ...s, rngSeed: rng.seed(), elapsedSeconds: state.elapsedSeconds + simulated };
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

  const serving = servingNow(s, config);
  const diner = nextDinerEvent(s, serving);
  if (diner) events.push({ t: diner.t, resolve: (x) => resolveDinerEvent(x, diner.index, config) });

  // Item pronto esperando espaço (remaining 0) não gera evento: sai quando abrir espaço.
  // A entrega em si acontece depois de cada evento, em `deliver`.
  const cooking = nextKitchenEvent(s.kitchen, config.cooking);
  if (cooking !== null) events.push({ t: cooking, resolve: (x) => x });

  const collection = nextCollection(s.generators, phase, config.generators);
  if (collection)
    events.push({ t: collection.t, resolve: (x) => collect(x, collection.id, collection.index, config, rng) });

  if (day) events.push({ t: s.tavern.nextCustomerIn, resolve: (x) => customerArrives(x, config, rng) });

  const hero = nextHeroEvent(s.heroes, serving, day);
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
  return phase === 'night' && config.combat.endNightWhenWaveCleared && waveCleared(s.defense.combat);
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
  const done = (x: GameState, cleared = false): PhaseResult => ({
    state: x,
    consumed: dt - left,
    waveCleared: cleared,
  });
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
  // Quem está sendo atendido só muda nos eventos, então vale para todo o trecho.
  const serving = servingNow(s, config);
  return {
    ...s,
    // Os eventos leem quanto falta para a fase acabar; no fim do passo o `step` grava o relógio de `advanceClock`.
    clock: { ...s.clock, phaseRemaining: Math.max(0, s.clock.phaseRemaining - t) },
    kitchen: elapseKitchen(s.kitchen, t, config.cooking),
    heroes: elapseHeroes(s.heroes, t, customersActive, serving),
    defense: s.defense.combat ? { ...s.defense, combat: elapseCombat(s.defense.combat, t, config) } : s.defense,
    generators: elapseCollection(s.generators, phase, t, config.generators),
    tavern: elapseTavern(s.tavern, t, customersActive, serving),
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
  options: StepOptions = {},
): GameState {
  let remaining = Math.min(Math.max(0, rawDtSeconds), loop.maxDtSeconds);
  let next = state;
  while (remaining > EPS) {
    const dt = Math.min(remaining, loop.maxSubstepSeconds);
    const before = next.clock;
    next = step(next, dt, simulation, options);
    remaining -= dt;
    if (options.stopAtPhaseChange && isPhaseAdvance(before, next.clock)) break;
  }
  return next;
}

/**
 * Integração das visitas de heróis com o GameState (usada pelo `step`).
 */
import { rollHeroArrival, seatWaitingHeroes } from './recruit';
import type { HeroVisitor, HeroesState } from './types';
import type { SimulationConfig } from '../loop';
import type { Rng } from '../rng';
import type { GameState } from '../state';
import { penalizedPrice } from '../upgrades';
import { recordSale } from '../reputation';
import { capacity, occupancy } from '../service';

/** Esperando atendimento sem atendente livre: o tempo dele não corre. */
const stalled = (v: HeroVisitor, serving: ReadonlySet<number>) => v.status === 'ordered' && !serving.has(v.ticket);

/** Próximo fim de espera, atendimento ou refeição entre os visitantes. */
export function nextHeroEvent(heroes: HeroesState, serving: ReadonlySet<number>): { index: number; t: number } | null {
  let next: { index: number; t: number } | null = null;
  heroes.visitors.forEach((v, index) => {
    if (v.status === 'ready' || stalled(v, serving)) return;
    if (next === null || v.timeLeft < next.t - 1e-9) next = { index, t: v.timeLeft };
  });
  return next;
}

/** Desconta tempo das esperas/atendimentos/refeições e, de Dia, da próxima chegada. */
export function elapseHeroes(
  heroes: HeroesState,
  t: number,
  arrivalsActive: boolean,
  serving: ReadonlySet<number>,
): HeroesState {
  if (!(t > 0)) return heroes;
  return {
    ...heroes,
    nextHeroIn: arrivalsActive ? Math.max(0, heroes.nextHeroIn - t) : heroes.nextHeroIn,
    visitors: heroes.visitors.map((v) =>
      v.status === 'ready' || stalled(v, serving) ? v : { ...v, timeLeft: Math.max(0, v.timeLeft - t) },
    ),
  };
}

/** Resolve a chegada de herói ou o fim da espera/refeição do visitante `index`. */
export function resolveHeroEvent(
  s: GameState,
  which: 'arrival' | number,
  config: SimulationConfig,
  rng: Rng,
): GameState {
  if (which === 'arrival') {
    // Taverna cheia: a chance de herói deste momento se perde (o garantido tenta de novo).
    if (occupancy(s.tavern, s.heroes) >= capacity(config.customers, s.upgrades, config.upgrades)) {
      return { ...s, heroes: { ...s.heroes, nextHeroIn: config.heroes.arrivalSeconds } };
    }
    return {
      ...s,
      heroes: rollHeroArrival(s.heroes, s.inventory, s.menu, s.clock.phaseRemaining, config, rng),
    };
  }
  const v = s.heroes.visitors[which];
  if (!v) return s;
  if (v.status === 'waiting') {
    // Cansou de esperar e foi embora.
    return { ...s, heroes: { ...s.heroes, visitors: s.heroes.visitors.filter((_, i) => i !== which) } };
  }
  if (v.status === 'ordered') {
    // Atendido: começa a comer.
    const visitors = s.heroes.visitors.slice();
    visitors[which] = { ...v, status: 'eating', timeLeft: config.heroes.eatingSeconds };
    return { ...s, heroes: { ...s.heroes, visitors } };
  }
  // Terminou de comer: paga (menos, se a taverna está danificada) e fica disponível para
  // recrutar até a noite.
  const paid = penalizedPrice(v.price, s.defense, config.tavern);
  const visitors = s.heroes.visitors.slice();
  visitors[which] = { ...v, status: 'ready', timeLeft: 0 };
  return {
    ...s,
    resources: { ...s.resources, gold: s.resources.gold + paid },
    heroes: { ...s.heroes, visitors },
    reputation: recordSale(s.reputation),
    stats: { ...s.stats, goldEarned: s.stats.goldEarned + paid, totalGold: s.stats.totalGold + paid },
  };
}

/** Serve pratos do cardápio aos heróis que estão esperando. */
export function seatHeroes(s: GameState, config: SimulationConfig): GameState {
  if (!s.heroes.visitors.some((v) => v.status === 'waiting')) return s;
  const r = seatWaitingHeroes(
    s.heroes,
    s.inventory,
    s.menu,
    config,
    s.tavern.nextTicket,
    config.customers.serviceSeconds,
  );
  return r.heroes === s.heroes
    ? s
    : { ...s, heroes: r.heroes, inventory: r.inventory, tavern: { ...s.tavern, nextTicket: r.nextTicket } };
}

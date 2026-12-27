/**
 * Integração das visitas de heróis com o GameState (usada pelo `step`).
 */
import { rollHeroArrival, seatWaitingHeroes } from './recruit';
import type { HeroVisitor, HeroesState } from './types';
import type { SimulationConfig } from '../loop';
import type { Rng } from '../rng';
import type { GameState } from '../state';
import { penalizedPrice, roundGold } from '../upgrades';
import { recordSales, reputationLevel } from '../reputation';
import { capacity, occupancy } from '../service';

/**
 * O tempo do visitante não corre: esperando atendimento sem atendente livre, ou esperando
 * prato de noite (quem pernoita não vai embora durante a noite).
 */
const stalled = (v: HeroVisitor, serving: ReadonlySet<number>, day: boolean) =>
  (v.status === 'ordered' && !serving.has(v.ticket)) || (v.status === 'waiting' && !day);

/** Próximo fim de espera, atendimento ou refeição entre os visitantes. */
export function nextHeroEvent(
  heroes: HeroesState,
  serving: ReadonlySet<number>,
  day: boolean,
): { index: number; t: number } | null {
  let next: { index: number; t: number } | null = null;
  heroes.visitors.forEach((v, index) => {
    if (v.status === 'ready' || stalled(v, serving, day)) return;
    if (next === null || v.timeLeft < next.t - 1e-9) next = { index, t: v.timeLeft };
  });
  return next;
}

/** Desconta tempo das esperas/atendimentos/refeições e, de Dia, da próxima chegada. */
export function elapseHeroes(heroes: HeroesState, t: number, day: boolean, serving: ReadonlySet<number>): HeroesState {
  if (!(t > 0)) return heroes;
  return {
    ...heroes,
    nextHeroIn: day ? Math.max(0, heroes.nextHeroIn - t) : heroes.nextHeroIn,
    visitors: heroes.visitors.map((v) =>
      v.status === 'ready' || stalled(v, serving, day) ? v : { ...v, timeLeft: Math.max(0, v.timeLeft - t) },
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
    const heroes = rollHeroArrival(s.heroes, s.inventory, s.menu, s.clock.phaseRemaining, config, rng);
    // Chegou sem tempo de ser atendido e comer antes da noite: pernoita na taverna.
    const late = s.clock.phaseRemaining < config.customers.serviceSeconds + config.heroes.eatingSeconds;
    if (!late || heroes.visitors.length === s.heroes.visitors.length) return { ...s, heroes };
    const visitors = heroes.visitors.slice();
    visitors[visitors.length - 1] = { ...visitors[visitors.length - 1]!, overnight: true };
    return { ...s, heroes: { ...heroes, visitors } };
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
  // Terminou de comer: paga e fica disponível para recrutar até a noite (de Dia).
  const visitors = s.heroes.visitors.slice();
  visitors[which] = { ...v, status: 'ready', timeLeft: 0 };
  return payMeal({ ...s, heroes: { ...s.heroes, visitors } }, v, config);
}

/** O herói paga o prato (menos, se a taverna está danificada) e conta como venda. */
function payMeal(s: GameState, v: HeroVisitor, config: SimulationConfig): GameState {
  const paid = penalizedPrice(v.price, s.defense, config.tavern);
  return {
    ...s,
    resources: { ...s.resources, gold: roundGold(s.resources.gold + paid) },
    reputation: recordSales(s.reputation, v.dishId ? [v.dishId] : [], config.reputation),
    stats: {
      ...s.stats,
      goldEarned: roundGold(s.stats.goldEarned + paid),
      totalGold: roundGold(s.stats.totalGold + paid),
    },
  };
}

/** Noite: ficam os heróis que pernoitam e os que já receberam o prato (passam a pernoitar); os outros vão embora. */
export function keepOvernightGuests(heroes: HeroesState): HeroesState {
  return {
    ...heroes,
    visitors: heroes.visitors
      .filter((v) => v.overnight || v.status === 'ordered' || v.status === 'eating')
      .map((v) => ({ ...v, overnight: true })),
  };
}

/**
 * Amanhecer: quem pernoitou e ainda estava sendo atendido ou comendo paga o prato agora.
 * Todos voltam a esperar um prato, com a espera normal: precisam comer de novo para poder
 * ser recrutados.
 */
export function wakeOvernightGuests(s: GameState, config: SimulationConfig): GameState {
  let out = s;
  for (const v of s.heroes.visitors) if (v.status === 'ordered' || v.status === 'eating') out = payMeal(out, v, config);
  const visitors = s.heroes.visitors.map((v): HeroVisitor => ({
    ...v,
    status: 'waiting',
    timeLeft: config.heroes.waitSeconds,
    price: 0,
    dishId: null,
    ticket: 0,
    overnight: false,
  }));
  return { ...out, heroes: { ...out.heroes, visitors } };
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
    reputationLevel(s.reputation.points, config.reputation),
  );
  return r.heroes === s.heroes
    ? s
    : { ...s, heroes: r.heroes, inventory: r.inventory, tavern: { ...s.tavern, nextTicket: r.nextTicket } };
}

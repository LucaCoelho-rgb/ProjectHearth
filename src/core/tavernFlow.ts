/**
 * Fluxo do salão integrado ao GameState (usado pelo `step`): chegada de clientes, fila de
 * atendimento e fim das refeições. As regras puras ficam em tavern.ts e service.ts.
 */
import type { SimulationConfig } from './loop';
import { recordSales } from './reputation';
import type { Rng } from './rng';
import { attendants, capacity, customerInterval, occupancy, servingTickets } from './service';
import type { GameState } from './state';
import { resolveArrival, type Diner, type TavernState } from './tavern';
import { penalizedPrice, roundGold } from './upgrades';

/** Senhas sendo atendidas agora (clientes e heróis). */
export function servingNow(s: GameState, config: SimulationConfig): Set<number> {
  return servingTickets(s.tavern, s.heroes, attendants(s.staff, config.staff));
}

/** Esperando atendimento sem atendente livre: o tempo dele não corre. */
const stalled = (d: Diner, serving: ReadonlySet<number>) => d.status === 'ordered' && !serving.has(d.ticket);

/** Próximo cliente a terminar o atendimento ou a refeição. */
export function nextDinerEvent(s: GameState, serving: ReadonlySet<number>): { index: number; t: number } | null {
  let next: { index: number; t: number } | null = null;
  s.tavern.diners.forEach((d, index) => {
    if (stalled(d, serving)) return;
    if (next === null || d.remaining < next.t - 1e-9) next = { index, t: d.remaining };
  });
  return next;
}

/** Desconta tempo de quem está sendo atendido ou comendo e, de Dia, da próxima chegada. */
export function elapseTavern(
  tavern: TavernState,
  t: number,
  customersActive: boolean,
  serving: ReadonlySet<number>,
): TavernState {
  if (!(t > 0)) return tavern;
  return {
    ...tavern,
    nextCustomerIn: customersActive ? Math.max(0, tavern.nextCustomerIn - t) : tavern.nextCustomerIn,
    diners: tavern.diners.map((d) => (stalled(d, serving) ? d : { ...d, remaining: Math.max(0, d.remaining - t) })),
  };
}

/** Atendido: começa a comer. Terminou de comer: paga (menos, se a taverna estiver danificada) e sai. */
export function resolveDinerEvent(s: GameState, index: number, config: SimulationConfig): GameState {
  const diner = s.tavern.diners[index];
  if (!diner) return s;
  if (diner.status === 'ordered') {
    const diners = s.tavern.diners.slice();
    diners[index] = { ...diner, status: 'eating', remaining: config.customers.eatingSeconds };
    return { ...s, tavern: { ...s.tavern, diners } };
  }
  const paid = penalizedPrice(diner.price, s.defense, config.tavern);
  return {
    ...s,
    resources: { ...s.resources, gold: roundGold(s.resources.gold + paid) },
    tavern: { ...s.tavern, diners: s.tavern.diners.filter((_, i) => i !== index) },
    // Cada item vendido (prato ou bebida) soma reputação e conta na demanda do dia.
    reputation: recordSales(
      s.reputation,
      diner.items.map((it) => it.itemId),
      config.reputation,
    ),
    stats: {
      ...s.stats,
      customersServed: s.stats.customersServed + 1,
      goldEarned: roundGold(s.stats.goldEarned + paid),
      totalGold: roundGold(s.stats.totalGold + paid),
    },
  };
}

/** Um cliente passa na porta: vai embora se estiver lotado; senão pede, entra (ou não) e pega senha. */
export function customerArrives(s: GameState, config: SimulationConfig, rng: Rng): GameState {
  const tavern = { ...s.tavern, nextCustomerIn: customerInterval(s.reputation.sales, config.customers) };
  const passed = s.stats.customersPassed + 1;
  if (occupancy(s.tavern, s.heroes) >= capacity(config.customers, s.upgrades, config.upgrades)) {
    return {
      ...s,
      tavern,
      stats: { ...s.stats, customersPassed: passed, customersTurnedAway: s.stats.customersTurnedAway + 1 },
    };
  }
  const arrival = resolveArrival(s.inventory, s.menu, s.drinkMenu, config, rng, s.reputation);
  return {
    ...s,
    inventory: arrival.inventory,
    tavern: arrival.diner
      ? {
          ...tavern,
          diners: [...tavern.diners, { ...arrival.diner, ticket: tavern.nextTicket }],
          nextTicket: tavern.nextTicket + 1,
        }
      : tavern,
    stats: { ...s.stats, customersPassed: passed },
  };
}

/**
 * Salão e atendimento (v0.2.12). Funções puras.
 *
 * - Lotação: clientes e heróis esperando ou comendo ocupam lugares; cheio, quem chega vai embora.
 * - Atendimento: quem já tem pedido entra numa fila por senha (`ticket`). Cada atendente
 *   (o taverneiro + Garçons contratados) atende uma pessoa por vez, em `serviceSeconds`;
 *   só depois ela começa a comer.
 * - Fluxo: a reputação (vendas) encurta o intervalo entre clientes.
 */
import type { UpgradeLevels } from './upgrades';
import type { CustomerConfig } from './tavern';
import type { HeroesState } from './heroes';
import type { TavernState } from './tavern';
import type { UpgradeDef, UpgradeId } from '../data/upgrades';

export interface StaffConfig {
  /** Atendentes sem contratar ninguém (o taverneiro). */
  baseAttendants: number;
  waiter: { name: string; baseCost: number; costMultiplier: number };
}

export interface StaffState {
  /** Garçons contratados. */
  waiters: number;
}

export function createStaff(): StaffState {
  return { waiters: 0 };
}

/** Custo do próximo Garçom (arredondado para baixo, como os geradores). */
export function waiterCost(config: StaffConfig, hired: number): number {
  return Math.floor(config.waiter.baseCost * Math.pow(config.waiter.costMultiplier, hired));
}

export function attendants(staff: StaffState, config: StaffConfig): number {
  return config.baseAttendants + staff.waiters;
}

/** Lugares da taverna: base + upgrade Salão. */
export function capacity(
  customers: Pick<CustomerConfig, 'capacity'>,
  levels: UpgradeLevels,
  upgrades: Record<UpgradeId, UpgradeDef>,
): number {
  return customers.capacity + levels.salao * upgrades.salao.perLevel;
}

/** Pessoas ocupando lugar: clientes (esperando atendimento ou comendo) e heróis que não estão prontos. */
export function occupancy(tavern: Pick<TavernState, 'diners'>, heroes: Pick<HeroesState, 'visitors'>): number {
  return tavern.diners.length + heroes.visitors.filter((v) => v.status !== 'ready').length;
}

/** Intervalo até o próximo cliente: base ÷ (1 + perSale × vendas), com piso. */
export function customerInterval(sales: number, config: Pick<CustomerConfig, 'arrival'>): number {
  const { baseSeconds, perSale, minSeconds } = config.arrival;
  return Math.max(minSeconds, baseSeconds / (1 + perSale * Math.max(0, sales)));
}

/**
 * Senhas sendo atendidas agora: as `count` menores entre quem está esperando atendimento
 * (clientes e heróis). Os demais esperam a vez.
 */
export function servingTickets(
  tavern: Pick<TavernState, 'diners'>,
  heroes: Pick<HeroesState, 'visitors'>,
  count: number,
): Set<number> {
  const waiting = [
    ...tavern.diners.filter((d) => d.status === 'ordered').map((d) => d.ticket),
    ...heroes.visitors.filter((v) => v.status === 'ordered').map((v) => v.ticket),
  ].sort((a, b) => a - b);
  return new Set(waiting.slice(0, Math.max(0, count)));
}

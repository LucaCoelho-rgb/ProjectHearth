/** Reputação da taverna para a UI. */
import type { SimulationConfig } from '../loop';
import { customerInterval } from '../service';
import type { GameSnapshot } from '../state';

export interface ReputationView {
  sales: number;
  /** Intervalo atual entre clientes, em segundos (a reputação encurta). */
  intervalSeconds: number;
  baseSeconds: number;
  minSeconds: number;
}

export function selectReputation(state: GameSnapshot, config: SimulationConfig): ReputationView {
  return {
    sales: state.reputation.sales,
    intervalSeconds: customerInterval(state.reputation.sales, config.customers),
    baseSeconds: config.customers.arrival.baseSeconds,
    minSeconds: config.customers.arrival.minSeconds,
  };
}

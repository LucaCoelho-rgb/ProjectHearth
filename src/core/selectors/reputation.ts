/** Reputação da taverna para a UI. */
import type { SimulationConfig } from '../loop';
import { pointsForLevel, reputationLevel } from '../reputation';
import { customerInterval } from '../service';
import type { GameSnapshot } from '../state';

export interface ReputationView {
  sales: number;
  /** Intervalo atual entre clientes, em segundos (a reputação encurta). */
  intervalSeconds: number;
  baseSeconds: number;
  minSeconds: number;
  level: number;
  maxLevel: number;
  points: number;
  /** Pontos para o próximo nível; null no nível máximo. */
  nextLevelPoints: number | null;
  /** Pontos percentuais somados à chance de entrar. */
  entryBonus: number;
  /** Fração somada ao preço recomendado. */
  priceBonus: number;
  pointsPerSale: number;
  pointsPerTavernHit: number;
}

export function selectReputation(state: GameSnapshot, config: SimulationConfig): ReputationView {
  const rc = config.reputation;
  const level = reputationLevel(state.reputation.points, rc);
  return {
    sales: state.reputation.sales,
    intervalSeconds: customerInterval(state.reputation.sales, config.customers),
    baseSeconds: config.customers.arrival.baseSeconds,
    minSeconds: config.customers.arrival.minSeconds,
    level,
    maxLevel: rc.maxLevel,
    points: state.reputation.points,
    nextLevelPoints: level < rc.maxLevel ? pointsForLevel(level + 1, rc) : null,
    entryBonus: level * rc.entryChancePerLevel,
    priceBonus: level * rc.pricePerLevel,
    pointsPerSale: rc.pointsPerSale,
    pointsPerTavernHit: rc.pointsPerTavernHit,
  };
}

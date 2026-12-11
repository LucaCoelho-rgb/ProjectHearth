/** Reputação da taverna para a UI. */
import type { GameSnapshot } from '../state';

export interface ReputationView {
  sales: number;
}

export function selectReputation(state: GameSnapshot): ReputationView {
  return { sales: state.reputation.sales };
}

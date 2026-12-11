/**
 * Reputação da taverna (v0.2.9). Por enquanto só conta as vendas feitas (clientes e
 * heróis que pagaram pelo prato). Efeitos (mais clientes, clientes melhores) entram depois.
 */
export interface ReputationState {
  /** Pratos vendidos na partida. */
  sales: number;
}

export function createReputation(): ReputationState {
  return { sales: 0 };
}

/** Registra uma venda. */
export function recordSale(reputation: ReputationState): ReputationState {
  return { ...reputation, sales: reputation.sales + 1 };
}

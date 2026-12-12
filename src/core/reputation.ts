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
  return recordSales(reputation, 1);
}

/** Registra `count` itens vendidos (um cliente pode pagar prato e bebida). */
export function recordSales(reputation: ReputationState, count: number): ReputationState {
  return { ...reputation, sales: reputation.sales + count };
}

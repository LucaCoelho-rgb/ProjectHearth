/**
 * Reputação da taverna. `sales` conta as vendas da partida (encurta o intervalo entre clientes,
 * v0.2.9). Desde a v0.3.28 (B3), `points` dá o nível: vendas somam, golpes diretos na taverna
 * tiram. O nível sobe a chance de entrar e o preço recomendado; `salesToday` dá a demanda de
 * cada prato no dia.
 */
export interface ReputationState {
  /** Pratos vendidos na partida. */
  sales: number;
  /** Pontos de reputação (0 até o teto, ver `maxPoints`). */
  points: number;
  /** Vendas de cada prato (por id do item) no dia atual; zera no amanhecer. */
  salesToday: Partial<Record<string, number>>;
}

export interface ReputationConfig {
  pointsPerSale: number;
  /** Pontos perdidos por golpe direto na taverna (inimigo sem herói de pé ou no amanhecer). */
  pointsPerTavernHit: number;
  /** Do nível L para o L+1 custa `levelCost` × (L + 1) pontos. */
  levelCost: number;
  maxLevel: number;
  /** Pontos que podem passar do necessário para o nível máximo (folga antes de cair de nível). */
  pointsAboveMax: number;
  /** Pontos percentuais somados à chance base de entrar, por nível. */
  entryChancePerLevel: number;
  /** Fração somada ao preço recomendado, por nível. */
  pricePerLevel: number;
  /** Cada venda do prato no dia multiplica a demanda por ele por este fator. */
  demandPerSale: number;
}

export function createReputation(): ReputationState {
  return { sales: 0, points: 0, salesToday: {} };
}

/** Pontos para chegar ao nível `level` desde o 0. */
export function pointsForLevel(level: number, config: ReputationConfig): number {
  return (config.levelCost * level * (level + 1)) / 2;
}

/** Teto dos pontos: o nível máximo mais a folga. */
export function maxPoints(config: ReputationConfig): number {
  return pointsForLevel(config.maxLevel, config) + config.pointsAboveMax;
}

export function reputationLevel(points: number, config: ReputationConfig): number {
  let level = 0;
  while (level < config.maxLevel && points >= pointsForLevel(level + 1, config)) level++;
  return level;
}

function withPoints(reputation: ReputationState, delta: number, config: ReputationConfig): ReputationState {
  return { ...reputation, points: Math.min(maxPoints(config), Math.max(0, reputation.points + delta)) };
}

/** Registra itens vendidos (um cliente pode pagar prato e bebida). */
export function recordSales(
  reputation: ReputationState,
  itemIds: readonly string[],
  config: ReputationConfig,
): ReputationState {
  const salesToday = { ...reputation.salesToday };
  for (const id of itemIds) salesToday[id] = (salesToday[id] ?? 0) + 1;
  const next = withPoints(reputation, itemIds.length * config.pointsPerSale, config);
  return { ...next, sales: reputation.sales + itemIds.length, salesToday };
}

/** `hits` golpes diretos na taverna. */
export function recordTavernHits(reputation: ReputationState, hits: number, config: ReputationConfig): ReputationState {
  return hits > 0 ? withPoints(reputation, -hits * config.pointsPerTavernHit, config) : reputation;
}

/** Amanhecer: a demanda de todos os pratos volta a 100%. */
export function newDayDemand(reputation: ReputationState): ReputationState {
  return { ...reputation, salesToday: {} };
}

/** Demanda (0 a 1) por um prato hoje. */
export function demandFor(reputation: ReputationState | undefined, itemId: string, config: ReputationConfig): number {
  return Math.pow(config.demandPerSale, reputation?.salesToday[itemId] ?? 0);
}

/** Preço recomendado com o bônus do nível, em ouro inteiro. */
export function levelPrice(base: number, level: number, config: ReputationConfig): number {
  return Math.round(base * (1 + config.pricePerLevel * level));
}

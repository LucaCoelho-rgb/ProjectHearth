/** Taverna: cardápio, clientes, cozinha, upgrades/reparo e atendimento. Apenas dados. */
import type { CookingConfig } from '../../core/kitchen';
import type { ReputationConfig } from '../../core/reputation';
import type { StaffConfig } from '../../core/service';
import type { CustomerConfig, MenuConfig } from '../../core/tavern';
import type { TavernUpgradeConfig } from '../../core/upgrades';

export const MENU: MenuConfig = {
  slots: 2,
  // Seção de bebidas do cardápio (v0.2.12).
  drinkSlots: 1,
  // O jogador ajusta o preço em ouro (±1g), de metade ao dobro do recomendado.
  priceFactor: { min: 0.5, max: 2 },
  // Pratos caros ganham também botões de ±5g.
  bigStep: { amount: 5, fromPrice: 20 },
};

export const CUSTOMERS: CustomerConfig = {
  // Intervalo entre clientes = base ÷ (1 + perSale × vendas), com piso (v0.2.12; antes, 8s fixos).
  arrival: { baseSeconds: 15, perSale: 0.02, minSeconds: 5 },
  eatingSeconds: 5,
  // Cada atendente leva este tempo para atender uma pessoa antes de ela começar a comer.
  serviceSeconds: 3,
  // Lugares na taverna: clientes e heróis esperando ou comendo (upgrade Salão soma).
  capacity: 3,
  // Pedido quando há prato e bebida no cardápio; com só um dos dois, pede esse.
  order: { dishOnly: 0.45, drinkOnly: 0.3, both: 0.25 },
  // Escolha do prato com peso pelo preço recomendado.
  choice: { exponent: 1 },
  // Chance de entrar = 60% × e^−(fator − 1), limitada a 5–95%: o ouro por cliente é máximo
  // no preço recomendado.
  chance: { base: 0.6, k: 1 },
  minChance: 0.05,
  maxChance: 0.95,
};

/**
 * Tempo de preparo por raridade do prato, em segundos (sorteado na faixa).
 * Upgrades de cozinha (futuros) multiplicam esse tempo por um fator < 1.
 */
export const COOKING: CookingConfig = {
  secondsByRarity: {
    comum: { min: 3, max: 5 },
    incomum: { min: 6, max: 9 },
    raro: { min: 10, max: 15 },
    epico: { min: 16, max: 24 },
  },
  // Fila de pratos (era 20 até a v0.2.11); Linhas de produção somam pratos em paralelo.
  queueLimit: 10,
  lines: 1,
  // Fila de bebidas, separada (upgrades/gerador próprios no futuro). O Fogão não vale aqui.
  drinkQueueLimit: 5,
  drinkLines: 1,
  batchSizes: [5, 10],
};

/**
 * Upgrades, reparo e penalidade da taverna (Bloco 5). Ver src/data/upgrades.ts.
 * Reparo: 0,15 ouro/HP com a taverna quase inteira, até 0,30 quando quase destruída, cobrado no menor
 * passo (o primeiro): "Reparar tudo" soma os passos.
 */
export const TAVERN: TavernUpgradeConfig = {
  costGrowth: 1.5,
  repair: { costPerHp: 0.15, steps: [0.25, 1] },
  maxPenalty: 0.5,
  saleMultiplier: 1,
  repairMultiplier: 1,
};

/** Atendimento (v0.2.12): o taverneiro atende sozinho; cada Garçom contratado soma 1 atendente. */
export const STAFF: StaffConfig = {
  baseAttendants: 1,
  waiter: { name: 'Garçom', baseCost: 20, costMultiplier: 1.5 },
};

/**
 * Reputação em níveis (B3, Luca em 2026-12-27): venda +1, golpe direto na taverna −2 (cliente que
 * vai embora não tira, por enquanto); L → L+1 = 5 × (L + 1) pontos, até o nível 10 (275 pontos, com teto de 325);
 * cada nível dá +3 p.p. na chance de entrar e +2% no preço recomendado. Demanda ×0,97 por venda
 * do prato no dia.
 */
export const REPUTATION: ReputationConfig = {
  pointsPerSale: 1,
  pointsPerTavernHit: 2,
  levelCost: 5,
  maxLevel: 10,
  // Luca, 2026-12-27: até 325 pontos (50 de folga no nível 10), para um golpe não derrubar o nível na hora.
  pointsAboveMax: 50,
  entryChancePerLevel: 0.03,
  pricePerLevel: 0.02,
  demandPerSale: 0.97,
};

/**
 * Preço recomendado calculado (B3, Luca em 2026-12-27): ingredientes por raridade × margem da
 * raridade do prato; bebidas com margem 1. Bife 6g, Carne Fina 12g, Filé 25/40g e Cerveja 4g
 * ficam iguais; a Salada passa de 5/10g para 6/12g.
 */
export const RECIPE_PRICING = {
  ingredientValue: { comum: 2, incomum: 4, raro: 8, epico: 13 },
  margin: { comum: 1.5, incomum: 1.5, raro: 1.6, epico: 1.55 },
  drinkMargin: 1,
} as const;

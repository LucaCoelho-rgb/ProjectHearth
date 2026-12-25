/** Taverna: cardápio, clientes, cozinha, upgrades/reparo e atendimento. Apenas dados. */
import type { CookingConfig } from '../../core/kitchen';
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
  costGrowth: 1.6,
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

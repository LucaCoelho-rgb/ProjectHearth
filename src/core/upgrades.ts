/**
 * Upgrades da taverna, reparo e penalidade por dano (Bloco 5). Funções puras.
 *
 * - Upgrades: comprados com ouro de Dia, custo = base × crescimento^nível.
 * - Reparo: de Dia, em passos (25% do HP máximo ou tudo). O preço por HP sobe com o
 *   estrago: `custoPorHp × (1 + fração de vida perdida)`, medido antes do reparo.
 * - Penalidade: enquanto danificada, o ouro das vendas e a chance de herói caem até
 *   `maxPenalty`, proporcional ao HP perdido.
 */
import { UPGRADE_IDS, type UpgradeDef, type UpgradeId } from '../data/upgrades';
import type { DefenseState } from './combat';
import type { SimulationConfig } from './loop';
import type { GameState } from './state';

export type UpgradeLevels = Record<UpgradeId, number>;

export interface TavernUpgradeConfig {
  /** Multiplicador do custo a cada nível. */
  costGrowth: number;
  repair: {
    /** Ouro por HP com a taverna quase inteira; sobe até o dobro quando quase destruída. */
    costPerHp: number;
    /** Botões de reparo: fração do HP máximo (1 = tudo). */
    steps: readonly number[];
  };
  /** Queda máxima de vendas e chance de herói com a taverna em 0 HP. */
  maxPenalty: number;
  /** Ouro das vendas × isto (1 sem relíquias; definido pela Bolsa do Mercador). */
  saleMultiplier: number;
  /** Custo do reparo × isto (1 sem relíquias; definido pelo Martelo do Mestre de Obras). */
  repairMultiplier: number;
}

export type UpgradeTables = Pick<SimulationConfig, 'upgrades' | 'tavern'>;

export function createUpgrades(): UpgradeLevels {
  return Object.fromEntries(UPGRADE_IDS.map((id) => [id, 0])) as UpgradeLevels;
}

/** Custo do próximo nível, ou null no nível máximo. */
export function upgradeCost(def: UpgradeDef, level: number, config: TavernUpgradeConfig): number | null {
  if (level >= def.maxLevel) return null;
  return Math.round(def.baseCost * Math.pow(config.costGrowth, level));
}

/** Fração do dano que chega à taverna (Reforço). */
export function tavernDamageFactor(levels: UpgradeLevels, tables: Pick<UpgradeTables, 'upgrades'>): number {
  return Math.max(0, 1 - tables.upgrades.reforco.perLevel * levels.reforco);
}

/** Multiplicador do tempo de preparo (Fogão). */
export function kitchenTimeMultiplier(levels: UpgradeLevels, tables: Pick<UpgradeTables, 'upgrades'>): number {
  return Math.max(0.1, 1 - tables.upgrades.fogao.perLevel * levels.fogao);
}

/** Fator sobre vendas e chance de herói: 1 com a taverna inteira, 1 − maxPenalty em 0 HP. */
export function damagePenalty(
  defense: Pick<DefenseState, 'tavernHp' | 'tavernMaxHp'>,
  config: TavernUpgradeConfig,
): number {
  if (!(defense.tavernMaxHp > 0)) return 1;
  const lost = Math.min(1, Math.max(0, 1 - defense.tavernHp / defense.tavernMaxHp));
  return 1 - config.maxPenalty * lost;
}

/** Arredonda para centésimos: guarda a fração do ouro sem acumular erro de ponto flutuante. */
export const roundGold = (gold: number): number => Math.round(gold * 100) / 100;

/** Ouro recebido por uma venda com relíquias e penalidade. Fica com a fração, senão preços vizinhos renderiam igual. */
export function penalizedPrice(
  price: number,
  defense: Pick<DefenseState, 'tavernHp' | 'tavernMaxHp'>,
  config: TavernUpgradeConfig,
): number {
  return roundGold(price * config.saleMultiplier * damagePenalty(defense, config));
}

/** Configuração com os efeitos de upgrades e da penalidade aplicados (usada no `step`). */
export function effectiveConfig(
  config: SimulationConfig,
  state: Pick<GameState, 'upgrades' | 'defense'>,
): SimulationConfig {
  const extraLines = state.upgrades.linhas * config.upgrades.linhas.perLevel;
  const penalty = damagePenalty(state.defense, config.tavern);
  if (extraLines === 0 && penalty === 1) return config;
  return {
    ...config,
    // Linhas de produção: mais pratos preparados ao mesmo tempo (bebidas não).
    cooking: { ...config.cooking, lines: config.cooking.lines + extraLines },
    heroes: { ...config.heroes, arrivalChance: config.heroes.arrivalChance * penalty },
  };
}

/** Aplica a compra de um nível (o ouro é cobrado pela ação). */
export function applyUpgrade(s: GameState, id: UpgradeId, config: SimulationConfig): GameState {
  const upgrades = { ...s.upgrades, [id]: s.upgrades[id] + 1 };
  const def = config.upgrades[id];
  let next: GameState = { ...s, upgrades };
  if (id === 'muralhas') {
    next = {
      ...next,
      defense: {
        ...s.defense,
        tavernMaxHp: s.defense.tavernMaxHp + def.perLevel,
        tavernHp: s.defense.tavernHp + def.perLevel,
      },
    };
  } else if (id === 'cardapio') {
    next = { ...next, menu: [...s.menu, ...Array.from({ length: def.perLevel }, () => null)] };
  } else if (id === 'despensa') {
    next = { ...next, inventory: [...s.inventory, ...Array.from({ length: def.perLevel }, () => null)] };
  } else if (id === 'fogao') {
    next = { ...next, kitchen: { ...s.kitchen, timeMultiplier: kitchenTimeMultiplier(upgrades, config) } };
  }
  return next;
}

/** HP que um passo de reparo recupera (fração do HP máximo, limitada ao que falta). */
export function repairAmount(defense: Pick<DefenseState, 'tavernHp' | 'tavernMaxHp'>, fraction: number): number {
  const lost = Math.max(0, defense.tavernMaxHp - defense.tavernHp);
  return Math.min(lost, Math.ceil(defense.tavernMaxHp * fraction - 1e-9));
}

/**
 * Custo do reparo de `amount` HP, cobrado no menor passo de reparo: cada passo fica mais barato
 * porque a taverna já está mais inteira. Assim "Reparar tudo" custa o mesmo que repetir o passo menor.
 */
export function repairCost(
  defense: Pick<DefenseState, 'tavernHp' | 'tavernMaxHp'>,
  amount: number,
  config: TavernUpgradeConfig,
): number {
  const { tavernMaxHp } = defense;
  const smallest = Math.min(...config.repair.steps);
  let hp = defense.tavernHp;
  let left = amount;
  let cost = 0;
  while (left > 1e-9) {
    const part = Math.min(left, repairAmount({ tavernHp: hp, tavernMaxHp }, smallest));
    if (!(part > 0)) break;
    cost += Math.ceil(part * config.repair.costPerHp * config.repairMultiplier * (2 - hp / tavernMaxHp) - 1e-9);
    hp += part;
    left -= part;
  }
  return cost;
}

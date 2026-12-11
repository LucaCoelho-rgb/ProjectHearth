/**
 * Seletores: visões derivadas do estado prontas para a UI exibir.
 * Toda conta (custo, se dá para comprar, ocupação do estoque) fica aqui, não nos componentes.
 */
import type { ItemId } from '../data/items';
import type { RarityId } from '../data/rarities';
import { getGeneratorCost } from './generators';
import type { ClockConfig } from './clock';
import { countUsedSlots } from './inventory';
import type { SimulationConfig } from './loop';
import {
  GENERATOR_IDS,
  type GameSnapshot,
  type GeneratorId,
  type PhaseId,
  type ResourceId,
} from './state';

export interface GeneratorView {
  id: GeneratorId;
  name: string;
  owned: number;
  /** Custo da próxima unidade. */
  nextCost: number;
  costResource: ResourceId;
  /** Há recurso suficiente para comprar a próxima unidade. */
  affordable: boolean;
  /** O gerador está trabalhando agora (fase certa e jogo não pausado). */
  active: boolean;
  /** Nomes dos itens que ele traz. */
  outputNames: string[];
  /** Segundos até a próxima entrega (menor temporizador), arredondados para cima; null sem unidades. */
  nextDeliveryIn: number | null;
}

export interface ClockView {
  phase: PhaseId;
  /** Segundos restantes inteiros, arredondados para cima (30 → 1). */
  secondsRemaining: number;
  /** Fração já decorrida da fase atual, de 0 a 1. */
  progress: number;
  dayNumber: number;
  isPaused: boolean;
  /** Pular para a Noite está disponível. */
  canSkipToNight: boolean;
}

export interface SlotView {
  index: number;
  itemId: ItemId;
  name: string;
  rarity: RarityId;
  rarityName: string;
  quantity: number;
  tags: string[];
}

export interface InventoryView {
  /** Um item por slot; `null` = slot vazio. */
  slots: (SlotView | null)[];
  used: number;
  capacity: number;
  maxStack: number;
  itemsLost: number;
}

export function selectGenerators(state: GameSnapshot, config: SimulationConfig): GeneratorView[] {
  return GENERATOR_IDS.map((id) => {
    const cfg = config.generators[id];
    const gen = state.generators[id];
    const nextCost = getGeneratorCost(cfg, gen.owned);
    const minTimer = gen.timers.length > 0 ? Math.min(...gen.timers) : null;
    return {
      id,
      name: cfg.name,
      owned: gen.owned,
      nextCost,
      costResource: cfg.costResource,
      affordable: state.resources[cfg.costResource] >= nextCost,
      active: !state.isPaused && cfg.activePhases.includes(state.clock.phase),
      outputNames: cfg.outputs.map((item) => config.items[item].name),
      nextDeliveryIn: minTimer === null ? null : Math.max(0, Math.ceil(minTimer - 1e-9)),
    };
  });
}

export function selectClock(state: GameSnapshot, config: ClockConfig): ClockView {
  const { phase, phaseRemaining, dayNumber } = state.clock;
  const duration = config.phases[phase].durationSeconds;
  const progress = duration > 0 ? 1 - phaseRemaining / duration : 1;
  return {
    phase,
    secondsRemaining: Math.max(0, Math.ceil(phaseRemaining - 1e-9)),
    progress: Math.min(1, Math.max(0, progress)),
    dayNumber,
    isPaused: state.isPaused,
    canSkipToNight: phase === 'day',
  };
}

export function selectInventory(state: GameSnapshot, config: SimulationConfig): InventoryView {
  return {
    slots: state.inventory.map((slot, index) => {
      if (!slot) return null;
      const item = config.items[slot.itemId];
      return {
        index,
        itemId: slot.itemId,
        name: item.name,
        rarity: slot.rarity,
        rarityName: config.rarities[slot.rarity].name,
        quantity: slot.quantity,
        tags: [...item.tags],
      };
    }),
    used: countUsedSlots(state.inventory),
    capacity: config.inventory.slotCount,
    maxStack: config.inventory.maxStack,
    itemsLost: state.stats.itemsLost,
  };
}

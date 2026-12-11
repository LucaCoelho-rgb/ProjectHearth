/** Seletor do estoque. */
import type { ItemId } from '../../data/items';
import type { RarityId } from '../../data/rarities';
import { countUsedSlots } from '../inventory';
import type { SimulationConfig } from '../loop';
import type { GameSnapshot } from '../state';

export interface SlotView {
  index: number;
  itemId: ItemId;
  name: string;
  rarity: RarityId;
  rarityName: string;
  quantity: number;
  /** Nomes de exibição das tags (ex.: "Terroso"). */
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
        tags: item.tags.map((t) => config.tags[t].name),
      };
    }),
    used: countUsedSlots(state.inventory),
    capacity: config.inventory.slotCount,
    maxStack: config.inventory.maxStack,
    itemsLost: state.stats.itemsLost,
  };
}

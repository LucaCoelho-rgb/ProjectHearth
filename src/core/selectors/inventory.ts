/** Seletor do estoque. */
import type { ItemId } from '../../data/items';
import type { RarityId } from '../../data/rarities';
import { GEAR_SLOT_NAMES } from '../../data/equipment';
import { HERO_STAT_NAMES, type HeroStatId } from '../../data/heroes';
import { gearBonus, isGear } from '../equipment';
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
  /** Só equipamentos: slot, nível e bônus que dá (ex.: "+2,4 Ataque"). `null` nos outros itens. */
  gear: { slotName: string; level: number; bonuses: { stat: HeroStatId; name: string; value: number }[] } | null;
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
        gear: isGear(slot.itemId)
          ? {
              slotName: GEAR_SLOT_NAMES[config.gear[slot.itemId].slot],
              level: slot.level ?? 1,
              bonuses: (
                Object.entries(gearBonus(slot.itemId, slot.rarity, slot.level ?? 1, config, slot.props)) as [
                  HeroStatId,
                  number,
                ][]
              ).map(([stat, value]) => ({ stat, name: HERO_STAT_NAMES[stat], value })),
            }
          : null,
      };
    }),
    used: countUsedSlots(state.inventory),
    // Slots da base mais os da Despensa (o array do estoque cresce com o upgrade).
    capacity: state.inventory.length,
    maxStack: config.inventory.maxStack,
    itemsLost: state.stats.itemsLost,
  };
}

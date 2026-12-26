/** Equipamentos de um herói da equipe e os itens do estoque que ele pode usar (painel de equipar). */
import { GEAR_SLOT_IDS, GEAR_SLOT_NAMES, type GearId, type GearSlotId } from '../../data/equipment';
import { HERO_STAT_NAMES, type HeroClassId, type HeroStatId } from '../../data/heroes';
import type { RarityId } from '../../data/rarities';
import { gearBonus, isGear, type GearProperty } from '../equipment';
import type { SimulationConfig } from '../loop';
import type { GameSnapshot } from '../state';

export interface GearItemView {
  itemId: GearId;
  name: string;
  rarity: RarityId;
  rarityName: string;
  level: number;
  bonuses: { stat: HeroStatId; name: string; value: number }[];
}

export interface GearCandidateView extends GearItemView {
  /** Posição no estoque (vai na ação equipItem). */
  slotIndex: number;
}

export interface GearSlotView {
  slot: GearSlotId;
  slotName: string;
  item: GearItemView | null;
  /** Itens do estoque que entram neste slot. */
  candidates: GearCandidateView[];
  /** Tirar precisa de um slot vazio no estoque. */
  canUnequip: boolean;
}

export interface HeroEquipmentView {
  heroId: number;
  name: string;
  classId: HeroClassId;
  className: string;
  rarity: RarityId;
  level: number;
  /** Equipar e tirar só de Dia. */
  canChange: boolean;
  inventoryFull: boolean;
  slots: GearSlotView[];
}

function itemView(
  itemId: GearId,
  rarity: RarityId,
  level: number,
  config: SimulationConfig,
  props?: readonly GearProperty[],
): GearItemView {
  return {
    itemId,
    name: config.items[itemId].name,
    rarity,
    rarityName: config.rarities[rarity].name,
    level,
    bonuses: (Object.entries(gearBonus(itemId, rarity, level, config, props)) as [HeroStatId, number][]).map(
      ([stat, value]) => ({ stat, name: HERO_STAT_NAMES[stat], value }),
    ),
  };
}

/** Slots de equipamento de um herói da equipe (null se ele não está na equipe). */
export function selectHeroEquipment(
  state: GameSnapshot,
  config: SimulationConfig,
  heroId: number,
): HeroEquipmentView | null {
  const hero = state.heroes.team.find((h) => h.id === heroId);
  if (!hero) return null;
  const day = state.clock.phase === 'day';
  const inventoryFull = !state.inventory.includes(null);
  const candidates: GearCandidateView[] = [];
  state.inventory.forEach((stack, slotIndex) => {
    if (stack && isGear(stack.itemId) && stack.level !== undefined) {
      candidates.push({ ...itemView(stack.itemId, stack.rarity, stack.level, config, stack.props), slotIndex });
    }
  });
  return {
    heroId: hero.id,
    name: hero.name,
    classId: hero.classId,
    className: config.classes[hero.classId].names[hero.gender],
    rarity: hero.rarity,
    level: hero.level,
    canChange: day,
    inventoryFull,
    slots: GEAR_SLOT_IDS.map((slot) => {
      const item = hero.equipment[slot];
      return {
        slot,
        slotName: GEAR_SLOT_NAMES[slot],
        item: item ? itemView(item.itemId, item.rarity, item.level, config, item.props) : null,
        candidates: candidates.filter((c) => config.gear[c.itemId].slot === slot),
        canUnequip: day && item !== null && !inventoryFull,
      };
    }),
  };
}

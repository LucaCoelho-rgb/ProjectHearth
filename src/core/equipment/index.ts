/**
 * Equipamentos (Fase 3, Bloco 2): bônus de cada item e sorteio do drop em combate.
 * Funções puras; os números ficam em src/data/equipment.ts.
 */
import {
  GEAR_IDS,
  GEAR_SLOT_IDS,
  type GearDef,
  type GearId,
  type GearRules,
  type GearSlotId,
} from '../../data/equipment';
import type { HeroStatId } from '../../data/heroes';
import type { ItemId } from '../../data/items';
import type { RarityId } from '../../data/rarities';
import { pickUniform, type Rng } from '../rng';
import type { StatModifier } from '../stats';

export interface GearTables {
  gear: Record<GearId, GearDef>;
  gearRules: GearRules;
}

/** É um equipamento do catálogo? */
export function isGear(itemId: ItemId): itemId is GearId {
  return (GEAR_IDS as readonly ItemId[]).includes(itemId);
}

/** Bônus fixos de um item: base × raridade × (1 + porNível × (nível − 1)), com 1 casa decimal. */
export function gearBonus(
  itemId: GearId,
  rarity: RarityId,
  level: number,
  tables: GearTables,
): Partial<Record<HeroStatId, number>> {
  const factor = tables.gearRules.rarityMultiplier[rarity] * (1 + tables.gearRules.perLevel * (Math.max(1, level) - 1));
  const bonus: Partial<Record<HeroStatId, number>> = {};
  for (const [stat, value] of Object.entries(tables.gear[itemId].bonus) as [HeroStatId, number][]) {
    bonus[stat] = Math.round(value * factor * 10) / 10;
  }
  return bonus;
}

/** Chance de um inimigo dropar equipamento: porCusto × custo; chefe sempre (se a regra mandar). */
export function gearDropChance(enemy: { cost: number; boss: boolean }, rules: GearRules): number {
  if (enemy.boss && rules.bossAlwaysDrops) return 1;
  return Math.min(1, Math.max(0, rules.dropChancePerCost * enemy.cost * rules.dropMultiplier));
}

export interface GearDrop {
  itemId: GearId;
  rarity: RarityId;
  level: number;
}

/** Sorteia o drop de um inimigo derrotado na noite `night` (raridade = a do inimigo), ou `null`. */
export function rollGearDrop(
  enemy: { cost: number; boss: boolean },
  rarity: RarityId,
  night: number,
  rng: Rng,
  tables: GearTables,
): GearDrop | null {
  if (rng() >= gearDropChance(enemy, tables.gearRules)) return null;
  return { itemId: pickUniform(rng, GEAR_IDS), rarity, level: Math.max(1, night) };
}

/** Item num slot de herói (mesmos dados do item no estoque). */
export interface EquippedItem {
  itemId: GearId;
  rarity: RarityId;
  level: number;
}

/** Herói sem nada equipado. */
export function emptyEquipment(): Record<GearSlotId, EquippedItem | null> {
  return Object.fromEntries(GEAR_SLOT_IDS.map((slot) => [slot, null])) as Record<GearSlotId, EquippedItem | null>;
}

/** Bônus dos itens equipados como modificadores fixos (fonte "equip:<item>", grupo "Itens" na ficha). */
export function equipmentModifiers(
  equipment: Partial<Record<GearSlotId, EquippedItem | null>> | undefined,
  tables: GearTables,
): StatModifier[] {
  const mods: StatModifier[] = [];
  for (const item of Object.values(equipment ?? {})) {
    if (!item) continue;
    for (const [stat, value] of Object.entries(gearBonus(item.itemId, item.rarity, item.level, tables)) as [
      HeroStatId,
      number,
    ][]) {
      mods.push({ source: `equip:${item.itemId}`, stat, flat: value });
    }
  }
  return mods;
}

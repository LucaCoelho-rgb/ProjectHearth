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

/** Propriedade sorteada de um item (B4): um stat a mais, somado ao bônus do tipo. */
export interface GearProperty {
  stat: HeroStatId;
  flat: number;
}

/**
 * Bônus de um item: base × raridade × (1 + porNível × (nível − 1)) mais as propriedades,
 * com 1 casa decimal.
 */
export function gearBonus(
  itemId: GearId,
  rarity: RarityId,
  level: number,
  tables: GearTables,
  props: readonly GearProperty[] = [],
): Partial<Record<HeroStatId, number>> {
  const factor = tables.gearRules.rarityMultiplier[rarity] * (1 + tables.gearRules.perLevel * (Math.max(1, level) - 1));
  const raw: Partial<Record<HeroStatId, number>> = {};
  for (const [stat, value] of Object.entries(tables.gear[itemId].bonus) as [HeroStatId, number][]) {
    raw[stat] = value * factor;
  }
  for (const p of props) raw[p.stat] = (raw[p.stat] ?? 0) + p.flat;
  const bonus: Partial<Record<HeroStatId, number>> = {};
  for (const [stat, value] of Object.entries(raw) as [HeroStatId, number][]) bonus[stat] = Math.round(value * 10) / 10;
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

/** Nível do item na noite x: max(1, ⌊x² / (curva + x)⌋). */
export function gearLevel(night: number, rules: Pick<GearRules, 'levelCurve'>): number {
  const x = Math.max(0, night);
  return Math.max(1, Math.floor((x * x) / (rules.levelCurve + x)));
}

/** Chance de cada slot de um inimigo vir equipado naquela noite. */
export function enemyGearChance(night: number, rules: Pick<GearRules, 'enemyGear'>): number {
  const g = rules.enemyGear;
  return Math.min(g.maxChance, Math.max(0, g.chancePerNight * (night - g.fromNight)));
}

/** Sorteia o equipamento de um inimigo: cada slot com a chance da noite, raridade = a do inimigo. */
export function rollEnemyGear(night: number, rarity: RarityId, rng: Rng, tables: GearTables): EquippedItem[] {
  const chance = enemyGearChance(night, tables.gearRules);
  if (!(chance > 0)) return [];
  const level = gearLevel(night, tables.gearRules);
  return GEAR_IDS.filter(() => rng() < chance).map((itemId) => ({ itemId, rarity, level }));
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
  return { itemId: pickUniform(rng, GEAR_IDS), rarity, level: gearLevel(night, tables.gearRules) };
}

/** Item num slot de herói (mesmos dados do item no estoque). */
export interface EquippedItem {
  itemId: GearId;
  rarity: RarityId;
  level: number;
  props?: GearProperty[] | undefined;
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
    for (const [stat, value] of Object.entries(gearBonus(item.itemId, item.rarity, item.level, tables, item.props)) as [
      HeroStatId,
      number,
    ][]) {
      mods.push({ source: `equip:${item.itemId}`, stat, flat: value });
    }
  }
  return mods;
}

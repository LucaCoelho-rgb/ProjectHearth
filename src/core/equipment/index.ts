/**
 * Equipamentos (Fase 3, Bloco 2): bônus de cada item e sorteio do drop em combate.
 * Funções puras; os números ficam em src/data/equipment.ts.
 */
import {
  GEAR_IDS,
  GEAR_SLOT_IDS,
  type GearDef,
  type GearId,
  type GearPropStat,
  type GearPropertyRules,
  type GearRules,
  type GearSlotId,
} from '../../data/equipment';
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

/**
 * Propriedade sorteada de um item (B4/B7): um stat a mais. `flat` é o valor no nível 1 e
 * raridade Comum; escala com raridade e nível como o bônus do tipo.
 */
export interface GearProperty {
  stat: GearPropStat;
  flat: number;
}

/** O que um equipamento carrega além de tipo, raridade e nível. */
export interface GearExtras {
  props?: GearProperty[] | undefined;
  /** Encantamento padrão do slot (itens épicos; ver `GearPropertyRules.enchantments`). */
  enchant?: string | undefined;
}

/**
 * Bônus de um item: (base + propriedades) × raridade × (1 + porNível × (nível − 1)), arredondado em
 * `gearRules.bonusDecimals` casas.
 */
export function gearBonus(
  itemId: GearId,
  rarity: RarityId,
  level: number,
  tables: GearTables,
  props: readonly GearProperty[] = [],
): Partial<Record<GearPropStat, number>> {
  const factor = tables.gearRules.rarityMultiplier[rarity] * (1 + tables.gearRules.perLevel * (Math.max(1, level) - 1));
  const raw: Partial<Record<GearPropStat, number>> = { ...tables.gear[itemId].bonus };
  for (const p of props) raw[p.stat] = (raw[p.stat] ?? 0) + p.flat;
  const scale = 10 ** tables.gearRules.bonusDecimals;
  const bonus: Partial<Record<GearPropStat, number>> = {};
  for (const [stat, value] of Object.entries(raw) as [GearPropStat, number][]) {
    bonus[stat] = Math.round(value * factor * scale) / scale;
  }
  return bonus;
}

/** Ouro para subir um item do nível `level` para o seguinte. */
export function gearUpgradeCost(rarity: RarityId, level: number, rules: GearRules): number {
  const u = rules.upgrade;
  return Math.round(u.baseCost * u.rarityCost[rarity] * u.growth ** (Math.max(1, level) - 1));
}

/** Sorteia as propriedades (sem repetir stat) e, em itens épicos, o encantamento do slot. */
export function rollGearExtras(
  itemId: GearId,
  rarity: RarityId,
  rng: Rng,
  tables: GearTables & { gearProperties: GearPropertyRules },
): GearExtras {
  const rules = tables.gearProperties;
  const slot = tables.gear[itemId].slot;
  const pool = rules.pools[slot].slice();
  const props: GearProperty[] = [];
  for (let n = Math.min(rules.countByRarity[rarity], pool.length); n > 0; n--) {
    const stat = pool.splice(Math.floor(rng() * pool.length), 1)[0]!;
    props.push({ stat, flat: rules.values[stat] ?? 0 });
  }
  const enchants = rules.enchantments[slot];
  const enchant = rarity === 'epico' && enchants.length > 0 ? pickUniform(rng, enchants) : undefined;
  return { ...(props.length ? { props } : {}), ...(enchant ? { enchant } : {}) };
}

/** Chance de um inimigo dropar equipamento: porCusto × custo; chefe sempre (se a regra mandar). */
export function gearDropChance(enemy: { cost: number; boss: boolean }, rules: GearRules): number {
  if (enemy.boss && rules.bossAlwaysDrops) return 1;
  return Math.min(1, Math.max(0, rules.dropChancePerCost * enemy.cost * rules.dropMultiplier));
}

export interface GearDrop extends GearExtras {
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
  tables: GearTables & { gearProperties: GearPropertyRules },
): GearDrop | null {
  if (rng() >= gearDropChance(enemy, tables.gearRules)) return null;
  const itemId = pickUniform(rng, GEAR_IDS);
  return { itemId, rarity, level: gearLevel(night, tables.gearRules), ...rollGearExtras(itemId, rarity, rng, tables) };
}

/** Item num slot de herói (mesmos dados do item no estoque). */
export interface EquippedItem extends GearExtras {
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
    for (const [stat, value] of Object.entries(gearBonus(item.itemId, item.rarity, item.level, tables, item.props)) as [
      GearPropStat,
      number,
    ][]) {
      if (stat !== 'critChance' && stat !== 'critDamage')
        mods.push({ source: `equip:${item.itemId}`, stat, flat: value });
    }
  }
  return mods;
}

/** Chance e dano de crítico que as propriedades dos itens equipados somam direto. */
export function equipmentCrit(
  equipment: Partial<Record<GearSlotId, EquippedItem | null>> | undefined,
  tables: GearTables,
): { chance: number; damage: number } {
  let chance = 0;
  let damage = 0;
  for (const item of Object.values(equipment ?? {})) {
    if (!item?.props) continue;
    const b = gearBonus(item.itemId, item.rarity, item.level, tables, item.props);
    chance += b.critChance ?? 0;
    damage += b.critDamage ?? 0;
  }
  return { chance, damage };
}

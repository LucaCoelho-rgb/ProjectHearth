/** Talentos de vilão (Bloco 5): quais o inimigo tem na noite e os efeitos deles. */
import type { EnemyId, VillainEffect } from '../../data/enemies';
import type { StatModifier } from '../stats';
import type { CombatTables, Combatant } from './types';
import { bossAt } from './wave';

type VillainHolder = Pick<Combatant, 'side' | 'enemyId' | 'talents'>;

/**
 * Ids dos talentos que o inimigo tem na noite `night`. Inimigo comum: um por noite de
 * `villainTalents.nights` já alcançada. Chefe: um por aparição em noites ≥ `bossFromNight`.
 */
export function villainTalentsAt(
  enemyId: EnemyId,
  night: number,
  tables: Pick<CombatTables, 'enemies' | 'combat'>,
): string[] {
  const def = tables.enemies[enemyId];
  const vt = tables.combat.villainTalents;
  let tier = 0;
  if (def.boss) {
    let seen = 0;
    for (let n = vt.bossFromNight; n <= night; n++) if (bossAt(n, tables)?.id === enemyId) seen++;
    tier = seen - (def.evolvesFromAppearance ?? 1) + 1;
  } else {
    tier = vt.nights.filter((n) => night >= n).length;
  }
  return def.talents.filter((t, i) => (t.tier ?? i + 1) <= tier).map((t) => t.id);
}

/** Efeitos dos talentos de vilão da unidade (vazio para heróis). */
export function villainEffects(u: VillainHolder, tables: Pick<CombatTables, 'enemies'>): VillainEffect[] {
  if (u.side !== 'enemy' || u.enemyId === null || u.talents.length === 0) return [];
  return tables.enemies[u.enemyId].talents.filter((t) => u.talents.includes(t.id)).map((t) => t.effect);
}

/** Talentos de stat da noite como multiplicadores do valor final (+20% de ATQ vale +20% em qualquer noite). */
export function villainStatMods(
  enemyId: EnemyId,
  night: number,
  tables: Pick<CombatTables, 'enemies' | 'combat'>,
): StatModifier[] {
  const talents = villainTalentsAt(enemyId, night, tables);
  return villainEffects({ side: 'enemy', enemyId, talents }, tables).flatMap((e) =>
    e.kind === 'stat' ? [{ source: 'talento', stat: e.stat, multiplier: 1 + e.percent }] : [],
  );
}

/** Primeiro efeito do tipo pedido, com o nome do talento. */
export function villainEffect<K extends VillainEffect['kind']>(
  u: VillainHolder,
  kind: K,
  tables: Pick<CombatTables, 'enemies'>,
): { name: string; effect: Extract<VillainEffect, { kind: K }> } | null {
  if (u.side !== 'enemy' || u.enemyId === null || u.talents.length === 0) return null;
  for (const t of tables.enemies[u.enemyId].talents) {
    if (t.effect.kind === kind && u.talents.includes(t.id)) {
      return { name: t.name, effect: t.effect as Extract<VillainEffect, { kind: K }> };
    }
  }
  return null;
}

/** Intervalo da habilidade especial do inimigo, com Ritual Rápido / Nova veloz. */
export function specialEvery(u: VillainHolder, every: number, tables: Pick<CombatTables, 'enemies'>): number {
  return villainEffect(u, 'specialEvery', tables)?.effect.every ?? every;
}

/** Fração da DEF do herói que os golpes do inimigo ignoram (Garras Perfurantes / Dilacerar). */
export function pierceOf(u: Combatant, tables: Pick<CombatTables, 'enemies'>): number {
  if (u.side !== 'enemy' || u.enemyId === null) return 0;
  return villainEffect(u, 'pierce', tables)?.effect.fraction ?? tables.enemies[u.enemyId].pierce ?? 0;
}

/** DEF extra do inimigo pela Aura de Terror de outro inimigo vivo (a maior, sem somar). */
export function auraBonus(u: Combatant, enemies: readonly Combatant[], tables: Pick<CombatTables, 'enemies'>): number {
  let bonus = 0;
  for (const e of enemies) {
    if (e === u || e.hp <= 0 || e.enemyId === null) continue;
    bonus = Math.max(bonus, tables.enemies[e.enemyId].aura?.defense ?? 0);
  }
  return bonus;
}

/** Bônus de ATQ da Legião: outros inimigos do mesmo tipo vivos em campo. */
export function legionBonus(
  u: Combatant,
  enemies: readonly Combatant[],
  tables: Pick<CombatTables, 'enemies'>,
): number {
  const legion = villainEffect(u, 'legion', tables);
  if (!legion) return 0;
  const allies = enemies.filter((e) => e !== u && e.hp > 0 && e.enemyId === u.enemyId).length;
  return Math.min(legion.effect.max, legion.effect.perAlly * allies);
}

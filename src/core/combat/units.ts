/** Regras de cada unidade: vida, formas do Druida, provocação, stats efetivos e mitigação. */
import { equipmentModifiers, rollEnemyGear } from '../equipment';
import { potentialScore, rollPotential } from '../heroes';
import type { Rng } from '../rng';
import { talentBonuses, type TalentBonuses } from '../talents';
import type { HeroClassId } from '../../data/heroes';
import type { CombatTables, Combatant, DruidForm, WaveEntry } from './types';
import { villainStatMods, villainTalentsAt } from './villain';
import { enemyPotentialConfig, enemyStats } from './wave';

export { EPS } from '../guards';

export function alive(u: Combatant): boolean {
  return u.hp > 0;
}

/**
 * Aplica uma perda de ATQ por um tempo. A mais forte vale: uma mais fraca não a substitui.
 * shortcut: a mais fraca é ignorada mesmo se fosse durar mais; guardar uma lista quando houver mais maldições.
 */
export function applyWeaken(u: Combatant, { reduction, seconds }: { reduction: number; seconds: number }) {
  if (!u.weaken || reduction >= u.weaken.reduction) u.weaken = { reduction, left: seconds };
}

/** Efeitos dos talentos de herói da unidade (os inimigos têm talentos de vilão, ver `villain.ts`). */
export function bonusesOf(u: Combatant, tables: Pick<CombatTables, 'talents'>): TalentBonuses {
  return talentBonuses(u.side === 'hero' ? u.talents : [], tables.talents);
}

export const isDruid = (u: Pick<Combatant, 'classId'>, tables: Pick<CombatTables, 'classes'>) =>
  u.classId !== null && tables.classes[u.classId].special.id === 'forma';

/** Pode ser o tank: Paladino ou Druida, menos o Druida preso na forma de Tigre (Espírito do Tigre). */
export const canTank = (
  u: { classId: HeroClassId | null; talents: readonly string[] },
  tables: Pick<CombatTables, 'classes' | 'talents'>,
) =>
  u.classId !== null &&
  (tables.classes[u.classId].taunt ||
    (isDruid(u, tables) && talentBonuses(u.talents, tables.talents).fixedForm !== 'tigre'));

/**
 * Tank principal: o primeiro Paladino ou Druida vivo na ordem da equipe (o jogador escolhe
 * a ordem de Dia). Só ele atrai os ataques; se cair, o próximo da lista assume.
 */
export function mainTank(
  heroes: readonly Combatant[],
  tables: Pick<CombatTables, 'classes' | 'talents'>,
): Combatant | null {
  return heroes.find((h) => alive(h) && canTank(h, tables)) ?? null;
}

/** Atrai os ataques: o tank principal, se for Paladino ou um Druida já na forma de Urso. */
export function isTaunting(
  u: Combatant,
  heroes: readonly Combatant[],
  tables: Pick<CombatTables, 'classes' | 'talents'>,
): boolean {
  if (u.side !== 'hero' || u.classId === null) return false;
  // Rugido (talento): o Druida na forma de Urso atrai os ataques mesmo sem ser o tank principal.
  if (u.form === 'urso' && bonusesOf(u, tables).bearTaunt) return true;
  if (mainTank(heroes, tables) !== u) return false;
  return tables.classes[u.classId].taunt || u.form === 'urso';
}

/**
 * Forma que o Druida quer agora: Urso se for o Urso tanque; Urso defensivo (só a defesa,
 * sem atrair ataques) abaixo de `bearBelow` de vida; senão Tigre.
 */
export function druidForm(u: Combatant, heroes: readonly Combatant[], tables: CombatTables): DruidForm {
  const fixed = bonusesOf(u, tables).fixedForm;
  if (fixed) return fixed;
  if (mainTank(heroes, tables) === u) return 'urso';
  return u.hp < u.maxHp * tables.combat.forms.bearBelow ? 'urso' : 'tigre';
}

/** Ataque, defesa e velocidade efetivos (forma do Druida, talentos de forma e Definhar). */
export function effectiveStats(u: Combatant, tables: Pick<CombatTables, 'combat' | 'talents'>) {
  const f = tables.combat.forms;
  const attack = u.weaken ? u.attack * (1 - u.weaken.reduction) : u.attack;
  if (u.form === 'urso') {
    const bonus = bonusesOf(u, tables).bearDefense ?? f.urso.defense;
    return { attack, defense: u.defense * (1 + bonus), speed: u.speed };
  }
  if (u.form === 'tigre') {
    const speed = bonusesOf(u, tables).tigerSpeed ?? f.tigre.speed;
    return { attack: attack * (1 + f.tigre.attack), defense: u.defense, speed: u.speed * (1 + speed) };
  }
  return { attack, defense: u.defense, speed: u.speed };
}

/** Dano depois da defesa: A/(A + DEF) do ataque, nunca menos que `minFraction` do ataque nem que 1. */
export function mitigate(attack: number, defense: number, armor: number, minFraction = 0): number {
  const reduced = (attack * armor) / (armor + Math.max(0, defense));
  return Math.max(1, Math.round(Math.max(reduced, attack * minFraction)));
}

export function makeEnemy(
  uid: number,
  w: WaveEntry,
  night: number,
  summoned: boolean,
  tables: CombatTables,
  rng: Rng,
): Combatant {
  // Potencial sorteado na entrada, com o teto daquela noite; a nota usa a faixa cheia, como nos heróis.
  const potential = rollPotential(rng, tables.enemyStatRules, enemyPotentialConfig(night, tables.combat));
  const gear = summoned ? [] : rollEnemyGear(night, w.rarity, rng, tables);
  const talents = villainTalentsAt(w.enemyId, night, tables);
  const st = enemyStats(w.enemyId, w.rarity, night, tables, potential, [
    ...equipmentModifiers(Object.fromEntries(gear.map((g) => [tables.gear[g.itemId].slot, g])), tables),
    ...villainStatMods(w.enemyId, night, tables),
  ]);
  const score = potentialScore(potential, tables.enemyStatRules, tables.combat.enemyPotential);
  return {
    uid,
    side: 'enemy',
    heroId: null,
    classId: null,
    enemyId: w.enemyId,
    name: tables.enemies[w.enemyId].name,
    rarity: w.rarity,
    maxHp: st.hp,
    hp: st.hp,
    attack: st.attack,
    defense: st.defense,
    speed: st.speed,
    bar: 0,
    charge: 0,
    shield: 0,
    form: null,
    summoned,
    regen: null,
    bleed: null,
    taunt: null,
    talents,
    undyingUsed: false,
    invulnerable: 0,
    weaken: null,
    healCut: null,
    summons: 0,
    potential: score,
    gear: gear.length,
    // shortcut: inimigos ainda sem Agilidade nem crítico; ganham depois, para os dois lados serem iguais (Luca, 2026-12-26).
    critChance: 0,
    critDamage: tables.combat.crit.baseDamage,
  };
}

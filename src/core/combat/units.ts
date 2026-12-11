/** Regras de cada unidade: vida, formas do Druída, provocação, stats efetivos e mitigação. */
import type { CombatTables, Combatant, DruidForm, WaveEntry } from './types';
import { enemyStats } from './wave';

export { EPS } from '../guards';

export function alive(u: Combatant): boolean {
  return u.hp > 0;
}

export const isDruid = (u: Combatant, tables: Pick<CombatTables, 'classes'>) =>
  u.classId !== null && tables.classes[u.classId].special.id === 'forma';

const canTank = (u: Combatant, tables: Pick<CombatTables, 'classes'>) =>
  u.classId !== null && (tables.classes[u.classId].taunt || isDruid(u, tables));

/**
 * Tank principal: o primeiro Paladino ou Druída vivo na ordem da equipe (o jogador escolhe
 * a ordem de Dia). Só ele atrai os ataques; se cair, o próximo da lista assume.
 */
export function mainTank(heroes: readonly Combatant[], tables: Pick<CombatTables, 'classes'>): Combatant | null {
  return heroes.find((h) => alive(h) && canTank(h, tables)) ?? null;
}

/** Atrai os ataques: o tank principal, se for Paladino ou um Druída já na forma de Urso. */
export function isTaunting(u: Combatant, heroes: readonly Combatant[], tables: Pick<CombatTables, 'classes'>): boolean {
  if (u.side !== 'hero' || u.classId === null || mainTank(heroes, tables) !== u) return false;
  return tables.classes[u.classId].taunt || u.form === 'urso';
}

/**
 * Forma que o Druída quer agora: Urso se for o Urso tanque; Urso defensivo (só a defesa,
 * sem atrair ataques) abaixo de `bearBelow` de vida; senão Tigre.
 */
export function druidForm(u: Combatant, heroes: readonly Combatant[], tables: CombatTables): DruidForm {
  if (mainTank(heroes, tables) === u) return 'urso';
  return u.hp < u.maxHp * tables.combat.forms.bearBelow ? 'urso' : 'tigre';
}

/** Ataque, defesa e velocidade efetivos (forma do Druída). */
export function effectiveStats(u: Combatant, tables: Pick<CombatTables, 'combat'>) {
  const f = tables.combat.forms;
  if (u.form === 'urso') return { attack: u.attack, defense: u.defense * (1 + f.urso.defense), speed: u.speed };
  if (u.form === 'tigre') {
    return { attack: u.attack * (1 + f.tigre.attack), defense: u.defense, speed: u.speed * (1 + f.tigre.speed) };
  }
  return { attack: u.attack, defense: u.defense, speed: u.speed };
}

export function mitigate(attack: number, defense: number, armor: number): number {
  return Math.max(1, Math.round((attack * armor) / (armor + Math.max(0, defense))));
}

export function makeEnemy(
  uid: number,
  w: WaveEntry,
  night: number,
  summoned: boolean,
  tables: CombatTables,
): Combatant {
  const st = enemyStats(w.enemyId, w.rarity, night, tables);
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
  };
}

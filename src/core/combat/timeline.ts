/** Linha do tempo do combate: quando acontece o próximo evento e o que muda com o tempo. */
import type { CombatState, CombatTables, Combatant, TimedEffect } from './types';
import { EPS } from '../guards';
import { alive, effectiveStats } from './units';

/** Segundos até a unidade agir (null = sem alvo ou caída). */
export function timeToAct(u: Combatant, c: CombatState, tables: CombatTables): number | null {
  if (!alive(u)) return null;
  if (u.side === 'hero' && c.enemies.length === 0) return null;
  const speed = effectiveStats(u, tables).speed;
  if (!(speed > 0)) return null;
  return (Math.max(0, 1 - u.bar) * tables.combat.actionSeconds) / speed;
}

/** Tempo até o próximo evento do combate (entrada de inimigo ou ação), ou null. */
export function nextCombatEvent(c: CombatState | null, tables: CombatTables): number | null {
  if (!c) return null;
  let t: number | null = null;
  for (const p of c.pending) if (t === null || p.in < t) t = p.in;
  for (const u of [...c.heroes, ...c.enemies]) {
    const a = timeToAct(u, c, tables);
    if (a !== null && (t === null || a < t)) t = a;
  }
  for (const e of c.enemies) {
    const b = bleedDeathIn(e);
    if (b !== null && (t === null || b < t)) t = b;
  }
  return t;
}

/** Segundos até o sangramento derrubar o inimigo (null se não derruba). */
function bleedDeathIn(u: Combatant): number | null {
  if (!u.bleed || !(u.bleed.perSecond > 0)) return null;
  if (u.hp <= EPS) return 0;
  const t = u.hp / u.bleed.perSecond;
  return t <= u.bleed.left + EPS ? t : null;
}

/** Aplica `t` segundos de um efeito contínuo; devolve o quanto rendeu e o efeito restante. */
function tickEffect(e: TimedEffect | null, t: number): { amount: number; next: TimedEffect | null } {
  if (!e) return { amount: 0, next: null };
  const used = Math.min(t, e.left);
  const left = e.left - used;
  return { amount: e.perSecond * used, next: left > EPS ? { ...e, left } : null };
}

/** Desconta `t` segundos: entradas se aproximam e as barras enchem. */
export function elapseCombat(c: CombatState | null, t: number, tables: CombatTables): CombatState | null {
  if (!c || !(t > 0)) return c;
  const fill = (u0: Combatant): Combatant => {
    if (!alive(u0)) return u0;
    let u = u0;
    if (u.regen) {
      const r = tickEffect(u.regen, t);
      const cut = u.healCut ? 1 - u.healCut.reduction : 1;
      u = { ...u, hp: Math.min(u.maxHp, u.hp + r.amount * cut), regen: r.next };
    }
    if (u.bleed) {
      const b = tickEffect(u.bleed, t);
      u = { ...u, hp: Math.max(0, u.hp - b.amount), bleed: b.next };
    }
    if (u.taunt) {
      const left = u.taunt.left - t;
      u = { ...u, taunt: left > EPS ? { ...u.taunt, left } : null };
    }
    if (u.weaken) {
      const left = u.weaken.left - t;
      u = { ...u, weaken: left > EPS ? { ...u.weaken, left } : null };
    }
    if (u.healCut) {
      const left = u.healCut.left - t;
      u = { ...u, healCut: left > EPS ? { ...u.healCut, left } : null };
    }
    if (u.invulnerable > 0) u = { ...u, invulnerable: Math.max(0, u.invulnerable - t) };
    if (u.side === 'hero' && c.enemies.length === 0) return u;
    const speed = effectiveStats(u, tables).speed;
    return { ...u, bar: Math.min(1, u.bar + (t * speed) / tables.combat.actionSeconds) };
  };
  return {
    ...c,
    pending: c.pending.map((p) => ({ ...p, in: Math.max(0, p.in - t) })),
    heroes: c.heroes.map(fill),
    enemies: c.enemies.map(fill),
  };
}

/** Estado mutável de um evento do combate e utilidades comuns (sorteio e registro). */
import type { SimulationConfig } from '../loop';
import type { Rng } from '../rng';
import type { GameState } from '../state';
import type { CombatLogEntry, CombatState } from './types';

/** Estado mutável durante a resolução de um evento (cópias rasas feitas na entrada). */
export interface Ctx {
  s: GameState;
  c: CombatState;
  tables: SimulationConfig;
  rng: Rng;
  /** O registro só é copiado quando o evento escreve nele (a maioria das ações escreve, as entradas não). */
  logCopied: boolean;
}

/** Multiplicador de crítico de um golpe (1 = sem crítico). Sem chance, não consome sorteio. */
export function critFactor(ctx: Ctx, attacker: { critChance: number; critDamage: number }): number {
  return attacker.critChance > 0 && ctx.rng() < attacker.critChance ? attacker.critDamage : 1;
}

/** Fator sorteado de um golpe, cura ou escudo (ex.: 0,85 a 1,15). */
export function roll(ctx: Ctx): number {
  return 1 + (ctx.rng() * 2 - 1) * ctx.tables.combat.variance;
}

export function log(ctx: Ctx, entry: CombatLogEntry) {
  const size = ctx.tables.combat.logSize;
  if (!ctx.logCopied) {
    // Copia já sem as linhas que vão sair, em vez de copiar tudo e depois tirar do começo.
    const old = ctx.c.log;
    ctx.c.log = old.slice(Math.max(0, old.length + 1 - size));
    ctx.logCopied = true;
  } else if (ctx.c.log.length >= size) {
    ctx.c.log.splice(0, ctx.c.log.length + 1 - size);
  }
  ctx.c.log.push(entry);
}

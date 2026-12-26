/** Texto do registro de combate em português (com cache: cada linha é formatada uma vez só). */
import type { CombatLogEntry } from '../combat';
import { formatNumber } from './number';

/**
 * As entradas do registro nunca mudam depois de criadas, então o texto de cada uma é
 * guardado na primeira vez. Assim o registro da noite inteira não é reformatado a cada tick.
 */
const cache = new WeakMap<CombatLogEntry, string>();

/** Linha do registro de combate em português. */
export function formatCombatLog(e: CombatLogEntry): string {
  let text = cache.get(e);
  if (text === undefined) {
    text = describe(e);
    cache.set(e, text);
  }
  return text;
}

function describe(e: CombatLogEntry): string {
  // Valores do combate podem ter casas decimais (cura, sangramento, rolagem): 1 casa no máximo.
  const n = formatNumber(e.amount ?? 0);
  switch (e.kind) {
    case 'hit':
      return `${e.actor} acerta ${e.target} (${n})${e.crit ? ', crítico!' : ''}`;
    case 'special':
      return `${e.actor} usa ${e.ability} em ${e.target} (${n})${e.crit ? ', crítico!' : ''}`;
    case 'down':
      return `${e.actor} caiu`;
    case 'heal':
      return `${e.actor} usa ${e.ability}: ${e.target} +${n} HP`;
    case 'revive':
      return `${e.actor} usa ${e.ability}: ${e.target} volta com ${n} HP`;
    case 'shield':
      return `${e.actor} usa ${e.ability}: escudo de ${n} na equipe`;
    case 'summon':
      return `${e.actor} usa ${e.ability}: surge um ${e.target}`;
    case 'form':
      return `${e.actor} vira ${e.ability}`;
    case 'tavern':
      return e.ability ? `${e.actor} usa ${e.ability} na taverna (${n})` : `${e.actor} ataca a taverna (${n})`;
    case 'regen':
      return `${e.actor} usa ${e.ability}: +${n} HP${e.seconds !== undefined ? ` em ${e.seconds}s` : ''}`;
    case 'bleed-down':
      return `${e.actor} sangrou até cair`;
    case 'taunt':
      return `${e.actor} usa ${e.ability}: atrai os golpes (−${n}% de dano${e.seconds !== undefined ? ` por ${e.seconds}s` : ''})`;
    case 'escort':
      return `${e.actor} chega protegido por um ${e.target}`;
    case 'dodge':
      return `${e.actor} usa ${e.ability}: evita o golpe de ${e.target}`;
    case 'rise':
      return `${e.actor} usa ${e.ability}: volta com ${n} HP`;
    case 'curse':
      return `${e.actor} usa ${e.ability}: −${n}% de ATQ nos heróis${e.seconds !== undefined ? ` por ${e.seconds}s` : ''}`;
    case 'undying':
      return `${e.actor} usa ${e.ability}: fica de pé com 1 de vida${e.seconds !== undefined ? ` e ${e.seconds}s sem receber dano` : ''}`;
  }
}

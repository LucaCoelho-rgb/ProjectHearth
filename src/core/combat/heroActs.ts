/**
 * Ação de herói: habilidade da classe (com os números trocados pelos talentos) ou ataque.
 * Talentos que mudam a habilidade: Carnificina (golpe em dois), Luz Divina (cura em todos),
 * Pacto Sombrio (golpe quando não há quem curar), Forma de Sombra (golpe em todos),
 * Martelo da Justiça (escudo + golpe) e Guardião Eterno (escudo que cura).
 */
import type { HeroSpecial } from '../../data/heroes';
import { talentSpecial } from '../talents';
import { log, roll, type Ctx } from './context';
import { healHero, hitEnemy, mostHurt } from './hits';
import type { Combatant } from './types';
import { alive, bonusesOf, druidForm, effectiveStats } from './units';

type SpecialOf<K extends HeroSpecial['id']> = Extract<HeroSpecial, { id: K }>;

/** Habilidade do herói com os talentos aplicados. */
export function heroSpecial(ctx: Ctx, u: Combatant): HeroSpecial {
  return talentSpecial(ctx.tables.classes[u.classId!].special, bonusesOf(u, ctx.tables));
}

/**
 * Ação de herói: com a carga cheia tenta a habilidade da classe; se ela não tiver uso agora
 * (ex.: ninguém para curar), ataca o primeiro inimigo e guarda a carga.
 */
export function heroAct(ctx: Ctx, u: Combatant) {
  const special = heroSpecial(ctx, u);
  if (special.id === 'forma') updateDruidForm(ctx, u);
  const target = ctx.c.enemies[0];
  if (u.charge >= special.every && trySpecial(ctx, u, special, target)) {
    u.charge = 0;
    return;
  }
  if (target) hitEnemy(ctx, u, target, effectiveStats(u, ctx.tables).attack);
}

/** Usa a habilidade; devolve false quando ela não tem uso agora. */
function trySpecial(ctx: Ctx, u: Combatant, special: HeroSpecial, target: Combatant | undefined): boolean {
  switch (special.id) {
    case 'forma':
      if (u.form === 'urso') return regenerate(ctx, u, special);
      return target ? claws(ctx, u, target, special) : false;
    case 'cura':
      return reviveOrHeal(ctx, u, special, target);
    case 'escudo':
      return shieldTeam(ctx, u, special, target);
    case 'golpe':
      if (!target) return false;
      brutalStrike(ctx, u, target, special);
      return true;
  }
}

/** Golpe Brutal; com Carnificina, o inimigo seguinte leva parte do dano. */
function brutalStrike(ctx: Ctx, u: Combatant, target: Combatant, special: SpecialOf<'golpe'>) {
  const next = ctx.c.enemies[1];
  const attack = effectiveStats(u, ctx.tables).attack * special.power;
  hitEnemy(ctx, u, target, attack, special.name);
  const b = bonusesOf(u, ctx.tables);
  if (b.cleave > 0 && next && alive(next) && ctx.c.enemies.includes(next)) {
    hitEnemy(ctx, u, next, attack * b.cleave, b.names.cleave ?? special.name);
  }
}

/** Druída troca de forma sozinho antes de agir (ver `druidForm`). */
function updateDruidForm(ctx: Ctx, u: Combatant) {
  const form = druidForm(u, ctx.c.heroes, ctx.tables);
  if (form === u.form) return;
  u.form = form;
  log(ctx, { kind: 'form', actor: u.name, ability: form === 'urso' ? 'Urso' : 'Tigre' });
}

/** Regeneração (Druída Urso): renova a duração, sem acumular. */
function regenerate(ctx: Ctx, u: Combatant, special: SpecialOf<'forma'>): boolean {
  const { name, perSecond: fraction, seconds } = special.bear;
  const perSecond = u.maxHp * fraction * roll(ctx);
  u.regen = { perSecond, left: seconds };
  log(ctx, { kind: 'regen', actor: u.name, amount: Math.round(perSecond * seconds), ability: name, seconds });
  return true;
}

/** Garras (Druída Tigre): ataque que deixa sangramento; soma com o que ainda falta sangrar. */
function claws(ctx: Ctx, u: Combatant, target: Combatant, special: SpecialOf<'forma'>): boolean {
  const { name, bleed, seconds } = special.tiger;
  const dmg = hitEnemy(ctx, u, target, effectiveStats(u, ctx.tables).attack, name);
  // Golpe esquivado (Intangível) não deixa sangramento.
  if (dmg > 0 && alive(target)) {
    const rest = target.bleed ? target.bleed.perSecond * target.bleed.left : 0;
    target.bleed = { perSecond: (rest + dmg * bleed) / seconds, left: seconds };
  }
  return true;
}

/**
 * Cura: revive um aliado caído; senão cura o mais ferido abaixo de `below` da vida (Luz Divina:
 * todos os feridos). Forma de Sombra troca a cura por um golpe em todos os inimigos; Pacto
 * Sombrio vira golpe quando não há quem curar.
 */
function reviveOrHeal(ctx: Ctx, u: Combatant, special: SpecialOf<'cura'>, target: Combatant | undefined): boolean {
  const down = ctx.c.heroes.find((h) => !alive(h));
  if (down) {
    down.hp = Math.min(down.maxHp, Math.max(1, Math.round(down.maxHp * special.revive * roll(ctx))));
    log(ctx, { kind: 'revive', actor: u.name, target: down.name, amount: down.hp, ability: special.name });
    return true;
  }
  const b = bonusesOf(u, ctx.tables);
  const attack = effectiveStats(u, ctx.tables).attack;
  if (b.shadowForm > 0) {
    const enemies = ctx.c.enemies.slice();
    if (enemies.length === 0) return false;
    for (const e of enemies) if (alive(e)) hitEnemy(ctx, u, e, attack * b.shadowForm, b.names.shadowForm);
    return true;
  }
  const hurt = mostHurt(ctx, special.below);
  if (!hurt) {
    if (b.smiteWhenIdle > 0 && target) {
      hitEnemy(ctx, u, target, attack * b.smiteWhenIdle, b.names.smiteWhenIdle);
      return true;
    }
    return false;
  }
  const targets = b.healAll ? ctx.c.heroes.filter((h) => alive(h) && h.hp < h.maxHp) : [hurt];
  for (const h of targets) {
    const healed = healHero(h, Math.round(h.maxHp * special.power * roll(ctx)));
    log(ctx, { kind: 'heal', actor: u.name, target: h.name, amount: healed, ability: special.name });
  }
  return true;
}

/**
 * Escudo em todos os heróis de pé (não soma com escudo maior que já exista). Guardião Eterno:
 * o escudo também cura; Martelo da Justiça: também acerta o primeiro inimigo.
 */
function shieldTeam(ctx: Ctx, u: Combatant, special: SpecialOf<'escudo'>, target: Combatant | undefined): boolean {
  const amount = Math.round(u.maxHp * special.power * roll(ctx));
  const b = bonusesOf(u, ctx.tables);
  for (const h of ctx.c.heroes) {
    if (!alive(h)) continue;
    h.shield = Math.max(h.shield, amount);
    if (b.shieldHeal > 0) healHero(h, h.maxHp * b.shieldHeal);
  }
  log(ctx, { kind: 'shield', actor: u.name, amount, ability: special.name });
  if (b.hammer > 0 && target && alive(target)) {
    hitEnemy(ctx, u, target, effectiveStats(u, ctx.tables).attack * b.hammer, b.names.hammer);
  }
  return true;
}

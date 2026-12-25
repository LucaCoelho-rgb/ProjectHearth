/**
 * Golpes e curas: dano em heróis (com escudo, vazamento para a taverna e talentos de defesa),
 * dano em inimigos (com talentos de ataque) e a queda de inimigos (ouro, XP e drop).
 */
import { EPS } from '../guards';
import { rollGearDrop } from '../equipment';
import { addGear } from '../inventory';
import { tavernDamageFactor } from '../upgrades';
import { log, roll, type Ctx } from './context';
import type { Combatant } from './types';
import { alive, bonusesOf, effectiveStats, mitigate } from './units';
import { villainEffect } from './villain';

export function hitTavern(ctx: Ctx, raw: number) {
  // Reforço (upgrade) reduz o que chega à taverna.
  const amount = raw * tavernDamageFactor(ctx.s.upgrades, ctx.tables);
  if (!(amount > 0)) return;
  const hp = Math.max(0, ctx.s.defense.tavernHp - amount);
  ctx.c.tavernDamage += ctx.s.defense.tavernHp - hp;
  ctx.s = { ...ctx.s, defense: { ...ctx.s.defense, tavernHp: hp, defeated: hp <= EPS } };
}

/** Muralha Viva (talento): cada herói de pé com o talento corta parte do que vaza. */
function tavernGuardFactor(ctx: Ctx): number {
  let factor = 1;
  for (const h of ctx.c.heroes) {
    if (!alive(h)) continue;
    const g = bonusesOf(h, ctx.tables).tavernGuard;
    if (g > 0) factor *= Math.max(0, 1 - g);
  }
  return factor;
}

/** Cura um herói de pé, sem passar do HP máximo (menos com Mordida Infecta); devolve quanto curou. */
export function healHero(target: Combatant, amount: number): number {
  if (!alive(target) || !(amount > 0)) return 0;
  const before = target.hp;
  const cut = target.healCut ? 1 - target.healCut.reduction : 1;
  target.hp = Math.min(target.maxHp, target.hp + amount * cut);
  return target.hp - before;
}

/** Golpe inimigo num herói: escudo absorve primeiro; uma fração vaza para a taverna. */
export function hitHero(ctx: Ctx, attacker: Combatant, target: Combatant, attack: number, ability?: string) {
  const armor = ctx.tables.combat.armor;
  const def = effectiveStats(target, ctx.tables).defense;
  const b = bonusesOf(target, ctx.tables);
  // Imortal: alguns segundos sem receber dano.
  if (target.invulnerable > 0) {
    log(ctx, { kind: ability ? 'special' : 'hit', actor: attacker.name, target: target.name, amount: 0, ability });
    return;
  }
  let reduction = b.damageReduction;
  for (const g of b.lowHpGuard) if (target.hp < target.maxHp * g.below) reduction += g.reduction;
  const raw = mitigate(attack * roll(ctx), def, armor, ctx.tables.combat.minDamageFraction);
  const dmg = reduction > 0 ? Math.max(1, Math.round(raw * Math.max(0, 1 - reduction))) : raw;
  const shielded = target.shield > 0;
  const absorbed = Math.min(target.shield, dmg);
  target.shield -= absorbed;
  target.hp = Math.max(0, target.hp - (dmg - absorbed));
  log(ctx, { kind: ability ? 'special' : 'hit', actor: attacker.name, target: target.name, amount: dmg, ability });
  hitTavern(ctx, ((dmg * armor) / (armor + def)) * tavernGuardFactor(ctx));
  // Mordida Infecta (talento de vilão): o herói atingido recebe menos cura por um tempo.
  const bite = villainEffect(attacker, 'healCut', ctx.tables);
  if (bite) target.healCut = { reduction: bite.effect.reduction, left: bite.effect.seconds };
  if (!alive(target) && b.undyingSeconds > 0 && !target.undyingUsed) {
    target.hp = 1;
    target.undyingUsed = true;
    target.invulnerable = b.undyingSeconds;
    log(ctx, { kind: 'undying', actor: target.name, ability: 'Imortal', seconds: b.undyingSeconds });
  }
  // Espinhos: devolve parte do dano a quem bateu (o dobro com Vingador e escudo ativo).
  if (b.thorns > 0 && alive(attacker) && attacker.side === 'enemy') {
    const mult = b.avenger && shielded ? b.avenger.thornsMultiplier : 1;
    attacker.hp = Math.max(0, attacker.hp - dmg * b.thorns * mult);
    if (!alive(attacker)) killEnemy(ctx, attacker, 'down');
  }
  if (!alive(target)) {
    target.bar = 0;
    target.charge = 0;
    target.shield = 0;
    target.regen = null;
    log(ctx, { kind: 'down', actor: target.name });
  }
}

/** Bônus de dano dos talentos de um herói contra um alvo (somados). */
function heroDamageBonus(ctx: Ctx, u: Combatant, target: Combatant): number {
  const b = bonusesOf(u, ctx.tables);
  let bonus = 0;
  for (const e of b.execute) if (target.hp < target.maxHp * e.below) bonus += e.bonus;
  if (b.bonusVsBleeding > 0 && target.bleed) bonus += b.bonusVsBleeding;
  if (b.rage > 0) bonus += b.rage * 10 * Math.max(0, 1 - u.hp / u.maxHp);
  if (b.zeal) bonus += Math.min(b.zeal.max, b.zeal.perEnemy * ctx.c.enemies.filter(alive).length);
  if (b.avenger && u.shield > 0) bonus += b.avenger.bonus;
  return bonus;
}

/** Golpe de herói num inimigo; derrotado sai do combate e pode dar ouro e ingrediente. */
export function hitEnemy(ctx: Ctx, attacker: Combatant, target: Combatant, attack: number, ability?: string): number {
  const b = attacker.side === 'hero' ? bonusesOf(attacker, ctx.tables) : null;
  const boosted = b ? attack * (1 + heroDamageBonus(ctx, attacker, target)) : attack;
  // Provocação do Zumbi reduz o dano dos golpes (o sangramento que já corre não muda).
  const reduction = target.taunt ? target.taunt.reduction : 0;
  const dmg =
    mitigate(boosted * roll(ctx), target.defense, ctx.tables.combat.armor, ctx.tables.combat.minDamageFraction) *
    (1 - reduction);
  target.hp = Math.max(0, target.hp - dmg);
  log(ctx, { kind: ability ? 'special' : 'hit', actor: attacker.name, target: target.name, amount: dmg, ability });
  if (b) {
    if (b.lifesteal > 0) healHero(attacker, dmg * b.lifesteal);
    if (b.drain > 0) {
      const hurt = mostHurt(ctx);
      if (hurt) healHero(hurt, dmg * b.drain);
    }
    if (b.weaken && alive(target)) target.weaken = { reduction: b.weaken.reduction, left: b.weaken.seconds };
  }
  if (!alive(target)) killEnemy(ctx, target, 'down');
  return dmg;
}

/** Herói de pé com a menor fração de vida (null se todos estão cheios). */
export function mostHurt(ctx: Ctx, below = 1): Combatant | null {
  let hurt: Combatant | null = null;
  for (const h of ctx.c.heroes) {
    if (!alive(h) || h.hp >= h.maxHp * below) continue;
    if (!hurt || h.hp / h.maxHp < hurt.hp / hurt.maxHp) hurt = h;
  }
  return hurt;
}

/** Inimigo derrotado (golpe, sangramento ou espinhos): sai do combate, dá ouro, XP e talvez um equipamento. */
export function killEnemy(ctx: Ctx, target: Combatant, kind: 'down' | 'bleed-down') {
  if (!ctx.c.enemies.includes(target)) return;
  // Remontar / Filactéria (talentos de vilão): uma vez por noite, chance de voltar com parte do HP.
  const rise = target.undyingUsed ? null : villainEffect(target, 'rise', ctx.tables);
  if (rise && ctx.rng() < rise.effect.chance) {
    target.undyingUsed = true;
    target.hp = Math.max(1, Math.round(target.maxHp * rise.effect.hp));
    target.bleed = null;
    log(ctx, { kind: 'rise', actor: target.name, amount: target.hp, ability: rise.name });
    return;
  }
  ctx.c.enemies = ctx.c.enemies.filter((e) => e !== target);
  ctx.c.kills += 1;
  ctx.s = { ...ctx.s, stats: { ...ctx.s.stats, enemiesDefeated: ctx.s.stats.enemiesDefeated + 1 } };
  log(ctx, { kind, actor: target.name });
  if (target.summoned || target.enemyId === null) return;
  const { gold, xp, boss } = ctx.tables.enemies[target.enemyId];
  if (boss) ctx.s = { ...ctx.s, stats: { ...ctx.s.stats, bossesDefeated: ctx.s.stats.bossesDefeated + 1 } };
  ctx.c.gold += gold;
  // Inimigo equipado dá mais XP: +xpPerItem por item vestido.
  ctx.c.xp += Math.round(xp * (1 + target.gear * ctx.tables.gearRules.enemyGear.xpPerItem));
  ctx.s = {
    ...ctx.s,
    resources: { ...ctx.s.resources, gold: ctx.s.resources.gold + gold },
    stats: { ...ctx.s.stats, totalGold: ctx.s.stats.totalGold + gold },
  };
  // Drop de equipamento (Bloco 2, Fase 3): nível pela curva da noite; raridade = a do inimigo. Combate não dropa mais ingrediente.
  const def = ctx.tables.enemies[target.enemyId];
  const drop = rollGearDrop(def, target.rarity, ctx.c.night, ctx.rng, ctx.tables);
  if (drop) {
    const r = addGear(ctx.s.inventory, drop.itemId, drop.rarity, drop.level);
    ctx.c.drops += r.added;
    ctx.s = {
      ...ctx.s,
      inventory: r.inventory,
      stats: { ...ctx.s.stats, itemsLost: ctx.s.stats.itemsLost + r.lost },
    };
  }
}

/** Resolução de cada evento do combate: entrada de inimigo, golpes, habilidades e quedas. */
import type { HeroSpecial } from '../../data/heroes';
import type { ItemId } from '../../data/items';
import { addItem } from '../inventory';
import type { SimulationConfig } from '../loop';
import { pickUniform, type Rng } from '../rng';
import type { GameState } from '../state';
import { tavernDamageFactor } from '../upgrades';
import { timeToAct } from './timeline';
import type { CombatLogEntry, CombatState, Combatant } from './types';
import { EPS } from '../guards';
import { alive, druidForm, effectiveStats, isTaunting, makeEnemy, mitigate } from './units';
import { enemyRarity } from './wave';

/** Estado mutável durante a resolução de um evento (cópias rasas feitas na entrada). */
interface Ctx {
  s: GameState;
  c: CombatState;
  tables: SimulationConfig;
  rng: Rng;
  /** O registro só é copiado quando o evento escreve nele (a maioria das ações escreve, as entradas não). */
  logCopied: boolean;
}

/** Fator sorteado de um golpe, cura ou escudo (ex.: 0,85 a 1,15). */
function roll(ctx: Ctx): number {
  return 1 + (ctx.rng() * 2 - 1) * ctx.tables.combat.variance;
}

/** Faixa de dano de um ataque, como mostrada na UI (ex.: ATQ 14 → 12–16). */
export function damageRange(attack: number, variance: number): { min: number; max: number } {
  return { min: Math.round(attack * (1 - variance)), max: Math.round(attack * (1 + variance)) };
}

function log(ctx: Ctx, entry: CombatLogEntry) {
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

function hitTavern(ctx: Ctx, raw: number) {
  // Reforço (upgrade) reduz o que chega à taverna.
  const amount = raw * tavernDamageFactor(ctx.s.upgrades, ctx.tables);
  if (!(amount > 0)) return;
  const hp = Math.max(0, ctx.s.defense.tavernHp - amount);
  ctx.c.tavernDamage += ctx.s.defense.tavernHp - hp;
  ctx.s = { ...ctx.s, defense: { ...ctx.s.defense, tavernHp: hp, defeated: hp <= EPS } };
}

/** Golpe inimigo num herói: escudo absorve primeiro; uma fração vaza para a taverna. */
function hitHero(ctx: Ctx, attacker: Combatant, target: Combatant, attack: number, ability?: string) {
  const armor = ctx.tables.combat.armor;
  const def = effectiveStats(target, ctx.tables).defense;
  const dmg = mitigate(attack * roll(ctx), def, armor);
  const absorbed = Math.min(target.shield, dmg);
  target.shield -= absorbed;
  target.hp = Math.max(0, target.hp - (dmg - absorbed));
  log(ctx, { kind: ability ? 'special' : 'hit', actor: attacker.name, target: target.name, amount: dmg, ability });
  hitTavern(ctx, (dmg * armor) / (armor + def));
  if (!alive(target)) {
    target.bar = 0;
    target.charge = 0;
    target.shield = 0;
    target.regen = null;
    log(ctx, { kind: 'down', actor: target.name });
  }
}

/** Golpe de herói num inimigo; derrotado sai do combate e pode dar ouro e ingrediente. */
function hitEnemy(ctx: Ctx, attacker: Combatant, target: Combatant, attack: number, ability?: string): number {
  // Provocação do Zumbi reduz o dano dos golpes (o sangramento que já corre não muda).
  const reduction = target.taunt ? target.taunt.reduction : 0;
  const dmg = mitigate(attack * roll(ctx), target.defense, ctx.tables.combat.armor) * (1 - reduction);
  target.hp = Math.max(0, target.hp - dmg);
  log(ctx, { kind: ability ? 'special' : 'hit', actor: attacker.name, target: target.name, amount: dmg, ability });
  if (!alive(target)) killEnemy(ctx, target, 'down');
  return dmg;
}

/** Inimigo derrotado (golpe ou sangramento): sai do combate, dá ouro, XP e talvez um ingrediente. */
function killEnemy(ctx: Ctx, target: Combatant, kind: 'down' | 'bleed-down') {
  ctx.c.enemies = ctx.c.enemies.filter((e) => e !== target);
  ctx.c.kills += 1;
  ctx.s = { ...ctx.s, stats: { ...ctx.s.stats, enemiesDefeated: ctx.s.stats.enemiesDefeated + 1 } };
  log(ctx, { kind, actor: target.name });
  if (target.summoned || target.enemyId === null) return;
  const { gold, xp } = ctx.tables.enemies[target.enemyId];
  ctx.c.gold += gold;
  ctx.c.xp += xp;
  ctx.s = {
    ...ctx.s,
    resources: { ...ctx.s.resources, gold: ctx.s.resources.gold + gold },
    stats: { ...ctx.s.stats, totalGold: ctx.s.stats.totalGold + gold },
  };
  if (ctx.rng() < ctx.tables.combat.dropChance) {
    const options = Object.values(ctx.tables.items).filter(
      (i) => i.kind === 'ingredient' && i.rarities.includes(target.rarity),
    );
    if (options.length > 0) {
      const item: ItemId = pickUniform(ctx.rng, options).id;
      const r = addItem(ctx.s.inventory, item, target.rarity, 1, ctx.tables.inventory);
      ctx.c.drops += r.added;
      ctx.s = {
        ...ctx.s,
        inventory: r.inventory,
        stats: { ...ctx.s.stats, itemsLost: ctx.s.stats.itemsLost + r.lost },
      };
    }
  }
}

type SpecialOf<K extends HeroSpecial['id']> = Extract<HeroSpecial, { id: K }>;

/**
 * Ação de herói: com a carga cheia tenta a habilidade da classe; se ela não tiver uso agora
 * (ex.: ninguém para curar), ataca o primeiro inimigo e guarda a carga.
 */
function heroAct(ctx: Ctx, u: Combatant) {
  const special = ctx.tables.classes[u.classId!].special;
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
      return reviveOrHeal(ctx, u, special);
    case 'escudo':
      return shieldTeam(ctx, u, special);
    case 'golpe':
      if (!target) return false;
      hitEnemy(ctx, u, target, effectiveStats(u, ctx.tables).attack * special.power, special.name);
      return true;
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
  if (alive(target)) {
    const rest = target.bleed ? target.bleed.perSecond * target.bleed.left : 0;
    target.bleed = { perSecond: (rest + dmg * bleed) / seconds, left: seconds };
  }
  return true;
}

/** Cura: revive um aliado caído; senão cura o mais ferido abaixo de `below` da vida. */
function reviveOrHeal(ctx: Ctx, u: Combatant, special: SpecialOf<'cura'>): boolean {
  const down = ctx.c.heroes.find((h) => !alive(h));
  if (down) {
    down.hp = Math.min(down.maxHp, Math.max(1, Math.round(down.maxHp * special.revive * roll(ctx))));
    log(ctx, { kind: 'revive', actor: u.name, target: down.name, amount: down.hp, ability: special.name });
    return true;
  }
  let hurt: Combatant | null = null;
  for (const h of ctx.c.heroes) {
    if (!alive(h) || h.hp >= h.maxHp * special.below) continue;
    if (!hurt || h.hp / h.maxHp < hurt.hp / hurt.maxHp) hurt = h;
  }
  if (!hurt) return false;
  const before = hurt.hp;
  hurt.hp = Math.min(hurt.maxHp, hurt.hp + Math.round(hurt.maxHp * special.power * roll(ctx)));
  log(ctx, { kind: 'heal', actor: u.name, target: hurt.name, amount: hurt.hp - before, ability: special.name });
  return true;
}

/** Escudo em todos os heróis de pé (não soma com escudo maior que já exista). */
function shieldTeam(ctx: Ctx, u: Combatant, special: SpecialOf<'escudo'>): boolean {
  const amount = Math.round(u.maxHp * special.power * roll(ctx));
  for (const h of ctx.c.heroes) if (alive(h)) h.shield = Math.max(h.shield, amount);
  log(ctx, { kind: 'shield', actor: u.name, amount, ability: special.name });
  return true;
}

function enemyAct(ctx: Ctx, u: Combatant) {
  const def = ctx.tables.enemies[u.enemyId!];
  const special = def.special;
  const living = ctx.c.heroes.filter(alive);
  if (special && u.charge >= special.every) {
    if (special.id === 'invocar' && ctx.c.enemies.length < ctx.tables.combat.maxEnemies) {
      u.charge = 0;
      const summon = ctx.tables.enemies[special.summon];
      const e = makeEnemy(
        ctx.c.nextUid++,
        { enemyId: summon.id, rarity: enemyRarity(summon, ctx.c.night) },
        ctx.c.night,
        true,
        ctx.tables,
      );
      ctx.c.enemies = [...ctx.c.enemies, e];
      log(ctx, { kind: 'summon', actor: u.name, target: e.name, ability: special.name });
      return;
    }
    if (special.id === 'provocar') {
      u.charge = 0;
      // Vai para a frente da fila: os heróis batem sempre no primeiro inimigo.
      ctx.c.enemies = [u, ...ctx.c.enemies.filter((e) => e !== u)];
      u.taunt = { reduction: special.reduction, left: special.seconds };
      log(ctx, {
        kind: 'taunt',
        actor: u.name,
        amount: Math.round(special.reduction * 100),
        ability: special.name,
        seconds: special.seconds,
      });
      return;
    }
    if (special.id === 'nova') {
      u.charge = 0;
      if (living.length === 0) {
        const raw = u.attack * roll(ctx);
        log(ctx, { kind: 'tavern', actor: u.name, amount: Math.round(raw), ability: special.name });
        hitTavern(ctx, raw);
        return;
      }
      for (const h of living) hitHero(ctx, u, h, u.attack * special.power, special.name);
      return;
    }
  }
  const target = living.find((h) => isTaunting(h, ctx.c.heroes, ctx.tables)) ?? living[0];
  if (!target) {
    const raw = u.attack * roll(ctx);
    log(ctx, { kind: 'tavern', actor: u.name, amount: Math.round(raw) });
    hitTavern(ctx, raw);
    return;
  }
  hitHero(ctx, u, target, u.attack);
}

/**
 * Resolve o próximo evento do combate (chamado quando `nextCombatEvent` chega a 0):
 * entrada de inimigo primeiro; senão age a unidade mais perto de agir (heróis antes em empate).
 */
export function resolveCombatEvent(state: GameState, config: SimulationConfig, rng: Rng): GameState {
  const c0 = state.defense.combat;
  if (!c0) return state;
  const c: CombatState = {
    ...c0,
    heroes: c0.heroes.map((u) => ({ ...u })),
    enemies: c0.enemies.map((u) => ({ ...u })),
    pending: c0.pending.slice(),
  };
  const ctx: Ctx = { s: state, c, tables: config, rng, logCopied: false };

  // Inimigo que o sangramento zerou cai antes de qualquer outra coisa.
  const bled = c.enemies.find((e) => !alive(e) || (e.bleed !== null && e.hp <= EPS));
  if (bled) {
    bled.hp = 0;
    killEnemy(ctx, bled, 'bleed-down');
    return { ...ctx.s, defense: { ...ctx.s.defense, combat: c } };
  }

  let best: { u: Combatant; t: number } | null = null;
  for (const u of [...c.heroes, ...c.enemies]) {
    const t = timeToAct(u, c, config);
    if (t !== null && (best === null || t < best.t - EPS)) best = { u, t };
  }
  const spawnIdx = c.pending.reduce((bi, p, i) => (bi < 0 || p.in < c.pending[bi]!.in ? i : bi), -1);
  const spawn = spawnIdx >= 0 ? c.pending[spawnIdx]! : null;

  if (spawn && (best === null || spawn.in <= best.t + EPS)) {
    c.pending.splice(spawnIdx, 1);
    const entering = makeEnemy(c.nextUid++, spawn, c.night, false, config);
    const escortId = config.enemies[spawn.enemyId].escortWhenAlone;
    if (escortId && c.enemies.length === 0) {
      // Entrou sozinho: chega com uma escolta invocada na frente (sem ouro nem drop).
      const escort = config.enemies[escortId];
      const e = makeEnemy(
        c.nextUid++,
        { enemyId: escortId, rarity: enemyRarity(escort, c.night) },
        c.night,
        true,
        config,
      );
      c.enemies = [e, entering];
      log(ctx, { kind: 'escort', actor: entering.name, target: e.name });
    } else {
      c.enemies = [...c.enemies, entering];
    }
  } else if (best) {
    const u = best.u;
    u.bar = 0;
    u.charge += 1;
    if (u.side === 'hero') heroAct(ctx, u);
    else enemyAct(ctx, u);
  }
  return { ...ctx.s, defense: { ...ctx.s.defense, combat: c } };
}

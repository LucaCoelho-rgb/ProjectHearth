/** Resolução de cada evento do combate: entrada de inimigo, golpes, habilidades e quedas. */
import type { EnemyId } from '../../data/enemies';
import type { SimulationConfig } from '../loop';
import type { Rng } from '../rng';
import type { GameState } from '../state';
import { timeToAct } from './timeline';
import type { CombatState, Combatant } from './types';
import { EPS } from '../guards';
import { log, roll, type Ctx } from './context';
import { heroAct } from './heroActs';
import { hitHero, hitTavern, killEnemy } from './hits';
import { alive, effectiveStats, isTaunting, makeEnemy } from './units';
import { legionBonus, specialEvery, villainEffect } from './villain';
import { enemyRarity } from './wave';

/** Faixa de dano de um ataque, como mostrada na UI (ex.: ATQ 14 → 12–16). */
export function damageRange(attack: number, variance: number): { min: number; max: number } {
  return { min: Math.round(attack * (1 - variance)), max: Math.round(attack * (1 + variance)) };
}

/** Invocado (ou escolta) de `summoner`: entra sem ouro nem drop; com Elo Sombrio, mais forte. */
function summonFor(ctx: Ctx, summoner: Combatant, enemyId: EnemyId): Combatant {
  const def = ctx.tables.enemies[enemyId];
  const e = makeEnemy(
    ctx.c.nextUid++,
    { enemyId, rarity: enemyRarity(def, ctx.c.night) },
    ctx.c.night,
    true,
    ctx.tables,
    ctx.rng,
  );
  const boost = villainEffect(summoner, 'summonBoost', ctx.tables);
  if (boost) {
    e.maxHp = Math.round(e.maxHp * (1 + boost.effect.percent));
    e.hp = e.maxHp;
    e.attack *= 1 + boost.effect.percent;
  }
  return e;
}

/** ATQ do inimigo agora: stats efetivos + Legião. */
function enemyAttack(ctx: Ctx, u: Combatant): number {
  return effectiveStats(u, ctx.tables).attack * (1 + legionBonus(u, ctx.c.enemies, ctx.tables));
}

/** Horda (talento de vilão): a habilidade especial também cura o próprio inimigo. */
function specialHeal(ctx: Ctx, u: Combatant) {
  const heal = villainEffect(u, 'specialHeal', ctx.tables);
  if (!heal) return;
  const before = u.hp;
  u.hp = Math.min(u.maxHp, u.hp + u.maxHp * heal.effect.fraction);
  log(ctx, { kind: 'heal', actor: u.name, target: u.name, amount: Math.round(u.hp - before), ability: heal.name });
}

/** Definhar (talento de vilão): os heróis atingidos pela habilidade especial perdem ATQ por um tempo. */
function specialWeaken(ctx: Ctx, u: Combatant, hit: readonly Combatant[]) {
  const curse = villainEffect(u, 'specialWeaken', ctx.tables);
  if (!curse) return;
  const { reduction, seconds } = curse.effect;
  for (const h of hit) if (alive(h)) h.weaken = { reduction, left: seconds };
  log(ctx, { kind: 'curse', actor: u.name, amount: Math.round(reduction * 100), ability: curse.name, seconds });
}

function enemyAct(ctx: Ctx, u: Combatant) {
  const def = ctx.tables.enemies[u.enemyId!];
  const special = def.special;
  const living = ctx.c.heroes.filter(alive);
  if (special && u.charge >= specialEvery(u, special.every, ctx.tables)) {
    if (special.id === 'invocar' && ctx.c.enemies.length < ctx.tables.combat.maxEnemies) {
      u.charge = 0;
      u.summons += 1;
      // Erguer Zumbi (talento): uma invocação em cada N é outro inimigo.
      const alt = villainEffect(u, 'summonAlt', ctx.tables);
      const e = summonFor(ctx, u, alt && u.summons % alt.effect.nth === 0 ? alt.effect.summon : special.summon);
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
      specialHeal(ctx, u);
      return;
    }
    if (special.id === 'nova') {
      u.charge = 0;
      if (living.length === 0) {
        const raw = enemyAttack(ctx, u) * roll(ctx);
        log(ctx, { kind: 'tavern', actor: u.name, amount: Math.round(raw), ability: special.name });
        hitTavern(ctx, raw);
        return;
      }
      const attack = enemyAttack(ctx, u) * special.power;
      for (const h of living) if (alive(u)) hitHero(ctx, u, h, attack, special.name);
      specialWeaken(ctx, u, living);
      return;
    }
  }
  const target = living.find((h) => isTaunting(h, ctx.c.heroes, ctx.tables)) ?? living[0];
  const attack = enemyAttack(ctx, u);
  if (!target) {
    const raw = attack * roll(ctx);
    log(ctx, { kind: 'tavern', actor: u.name, amount: Math.round(raw) });
    hitTavern(ctx, raw);
    return;
  }
  hitHero(ctx, u, target, attack);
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
    const entering = makeEnemy(c.nextUid++, spawn, c.night, false, config, ctx.rng);
    const escortId = config.enemies[spawn.enemyId].escortWhenAlone;
    if (escortId && c.enemies.length === 0) {
      // Entrou sozinho: chega com uma escolta invocada na frente (sem ouro nem drop).
      const e = summonFor(ctx, entering, escortId);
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

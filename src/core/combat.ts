/**
 * Combate noturno (Bloco 4): auto-battler determinístico, resolvido ação a ação dentro do `step`.
 *
 * - A onda da noite é sorteada no amanhecer anterior (`nextWave`), então o jogador vê quem vem.
 * - Na virada para a Noite, a equipe viva entra com HP cheio e os inimigos chegam em sequência.
 * - Cada unidade enche a barra de ação (`actionSeconds / speed`) e ataca ao completar.
 *   A cada `every` ações sai a habilidade especial da classe (ver src/data/heroes.ts).
 * - Dano = ataque × A/(A + defesa), mínimo 1 (A = `armor`).
 * - Golpe inimigo em herói vaza para a taverna: dano × A/(A + defesa do herói), reduzido
 *   pelo upgrade Reforço.
 *   Sem heróis de pé, o golpe acerta a taverna em cheio. Taverna em 0 = derrota.
 * - No amanhecer: heróis caídos ficam caídos (reviver custa ouro), quem sobreviveu se recupera,
 *   e vencer a noite (todos os inimigos derrotados) dá ouro extra. Receitas novas por marco.
 */
import { ENEMY_IDS, type EnemyDef, type EnemyId } from '../data/enemies';
import type { HeroClassId, HeroStats } from '../data/heroes';
import type { ItemId } from '../data/items';
import type { RarityId } from '../data/rarities';
import type { RecipeId } from '../data/recipes';
import { computeStats, heroStats, rarityModifiers, type StatModifier } from './heroes';
import { addItem } from './inventory';
import { tavernDamageFactor } from './upgrades';
import type { SimulationConfig } from './loop';
import { pickUniform, type Rng } from './rng';
import type { GameState } from './state';

export interface CombatConfig {
  /** Segundos para encher a barra de ação com velocidade 1. */
  actionSeconds: number;
  /** Constante de armadura A em A/(A + defesa): dano recebido e vazamento para a taverna. */
  armor: number;
  /** Variação de cada golpe/cura/escudo: fator sorteado entre 1−variance e 1+variance. */
  variance: number;
  tavernMaxHp: number;
  /** Orçamento da onda = base + porNoite × noite. */
  waveBudget: { base: number; perNight: number };
  /** Primeiro inimigo entra aos X s da noite; os outros, a cada Y s. */
  firstSpawnSeconds: number;
  spawnIntervalSeconds: number;
  /** Escala de HP e ataque dos inimigos por noite depois da primeira (0.1 = +10%/noite). */
  scalingPerNight: number;
  /** Noites de chefe: múltiplos deste número. */
  bossEvery: number;
  /** Máximo de inimigos de pé ao mesmo tempo (limita invocações). */
  maxEnemies: number;
  /** Ouro por vencer a noite = base + porNoite × noite. */
  victoryGold: { base: number; perNight: number };
  /** Chance de um inimigo (não invocado) deixar 1 ingrediente da raridade dele. */
  dropChance: number;
  /** Linhas guardadas do registro de combate. */
  logSize: number;
  /** Formas do Druída: percentuais aplicados sobre os stats da noite. */
  forms: {
    urso: { defense: number };
    tigre: { attack: number; speed: number };
    /** Vira Urso abaixo desta fração de vida, mesmo com outro tanque de pé. */
    bearBelow: number;
  };
  /** Receitas liberadas ao sobreviver à noite N. */
  recipeUnlocks: readonly { night: number; recipeId: RecipeId }[];
}

export interface WaveEntry {
  enemyId: EnemyId;
  rarity: RarityId;
}

export type DruidForm = 'urso' | 'tigre';

export interface Combatant {
  uid: number;
  side: 'hero' | 'enemy';
  /** Herói da equipe (lado hero). */
  heroId: number | null;
  classId: HeroClassId | null;
  enemyId: EnemyId | null;
  name: string;
  rarity: RarityId;
  maxHp: number;
  hp: number;
  attack: number;
  defense: number;
  speed: number;
  /** Barra de ação, de 0 a 1. */
  bar: number;
  /** Ações desde a última habilidade especial. */
  charge: number;
  /** Absorve dano antes do HP. */
  shield: number;
  form: DruidForm | null;
  /** Invocado por outro inimigo: não dá ouro nem drop. */
  summoned: boolean;
  /** Cura contínua (Regeneração do Druída Urso): HP por segundo e segundos restantes. */
  regen: TimedEffect | null;
  /** Dano contínuo (sangramento das Garras do Druída Tigre). */
  bleed: TimedEffect | null;
}

export interface TimedEffect {
  perSecond: number;
  left: number;
}

export interface PendingSpawn extends WaveEntry {
  /** Segundos até entrar. */
  in: number;
}

export type CombatLogKind =
  | 'hit'
  | 'special'
  | 'down'
  | 'heal'
  | 'revive'
  | 'shield'
  | 'summon'
  | 'form'
  | 'tavern'
  | 'regen'
  | 'bleed-down';

export interface CombatLogEntry {
  kind: CombatLogKind;
  actor: string;
  target?: string | undefined;
  amount?: number | undefined;
  ability?: string | undefined;
}

export interface CombatState {
  night: number;
  heroes: Combatant[];
  enemies: Combatant[];
  pending: PendingSpawn[];
  nextUid: number;
  log: CombatLogEntry[];
  kills: number;
  /** Ouro ganho nesta noite (inimigos derrotados). */
  gold: number;
  drops: number;
  tavernDamage: number;
}

export interface NightReport {
  night: number;
  /** Todos os inimigos derrotados antes do amanhecer. */
  won: boolean;
  kills: number;
  /** Ouro dos inimigos + bônus de vitória. */
  gold: number;
  drops: number;
  tavernDamage: number;
  /** Nomes dos heróis que caíram. */
  fallen: string[];
  unlocked: RecipeId[];
}

export interface DefenseState {
  tavernHp: number;
  tavernMaxHp: number;
  nightsSurvived: number;
  /** Onda da próxima noite (sorteada no amanhecer). */
  nextWave: WaveEntry[];
  combat: CombatState | null;
  lastReport: NightReport | null;
  /** HP da taverna chegou a 0: a partida acabou. */
  defeated: boolean;
}

export type CombatTables = Pick<
  SimulationConfig,
  'combat' | 'enemies' | 'classes' | 'heroRarities' | 'heroes' | 'items' | 'inventory'
>;

const EPS = 1e-9;

export function createDefense(config: CombatConfig, nextWave: WaveEntry[]): DefenseState {
  return {
    tavernHp: config.tavernMaxHp,
    tavernMaxHp: config.tavernMaxHp,
    nightsSurvived: 0,
    nextWave,
    combat: null,
    lastReport: null,
    defeated: false,
  };
}

/** Raridade do inimigo naquela noite. */
export function enemyRarity(def: EnemyDef, night: number): RarityId {
  return def.upgrade && night >= def.upgrade.night ? def.upgrade.rarity : def.rarity;
}

/** Stats do inimigo: base + raridade (mesma tabela dos heróis) + escala da noite. */
export function enemyStats(
  enemyId: EnemyId,
  rarity: RarityId,
  night: number,
  tables: Pick<CombatTables, 'enemies' | 'heroRarities' | 'combat'>,
): HeroStats {
  const scale = tables.combat.scalingPerNight * Math.max(0, night - 1);
  const mods: StatModifier[] = [...rarityModifiers(rarity, tables)];
  if (scale > 0) {
    mods.push({ source: 'noite', stat: 'hp', percent: scale }, { source: 'noite', stat: 'attack', percent: scale });
  }
  return computeStats(tables.enemies[enemyId].base, mods);
}

/**
 * Sorteia a onda da noite `night`: chefe nas noites múltiplas de `bossEvery` (no fim) e
 * inimigos liberados até gastar o orçamento. Com uma só opção, não consome RNG.
 */
export function rollWave(night: number, tables: Pick<CombatTables, 'enemies' | 'combat'>, rng: Rng): WaveEntry[] {
  const { waveBudget, bossEvery } = tables.combat;
  const defs = ENEMY_IDS.map((id) => tables.enemies[id]);
  let budget = waveBudget.base + waveBudget.perNight * night;
  const wave: WaveEntry[] = [];
  for (let guard = 0; guard < 200; guard++) {
    const options = defs.filter((d) => !d.boss && d.unlockNight <= night && d.cost > 0 && d.cost <= budget);
    if (options.length === 0) break;
    const def = options.length === 1 ? options[0]! : pickUniform(rng, options);
    wave.push({ enemyId: def.id, rarity: enemyRarity(def, night) });
    budget -= def.cost;
  }
  if (bossEvery > 0 && night % bossEvery === 0) {
    for (const d of defs) if (d.boss && d.unlockNight <= night) wave.push({ enemyId: d.id, rarity: enemyRarity(d, night) });
  }
  return wave;
}

function alive(u: Combatant): boolean {
  return u.hp > 0;
}

const isDruid = (u: Combatant, tables: Pick<CombatTables, 'classes'>) =>
  u.classId !== null && tables.classes[u.classId].special.id === 'forma';

/**
 * Druída "Urso tanque": sem Paladino (classe que provoca) de pé, o primeiro Druída vivo da
 * equipe. Só ele atrai os ataques entre os Druídas.
 */
export function tankDruid(heroes: readonly Combatant[], tables: Pick<CombatTables, 'classes'>): Combatant | null {
  const living = heroes.filter(alive);
  if (living.some((h) => h.classId !== null && tables.classes[h.classId].taunt)) return null;
  return living.find((h) => isDruid(h, tables)) ?? null;
}

/** Atrai os ataques: Paladino, ou o Urso tanque já na forma de Urso. */
function isTaunting(u: Combatant, heroes: readonly Combatant[], tables: Pick<CombatTables, 'classes'>): boolean {
  if (u.side !== 'hero' || u.classId === null) return false;
  if (tables.classes[u.classId].taunt) return true;
  return u.form === 'urso' && tankDruid(heroes, tables) === u;
}

/**
 * Forma que o Druída quer agora: Urso se for o Urso tanque; Urso defensivo (só a defesa,
 * sem atrair ataques) abaixo de `bearBelow` de vida; senão Tigre.
 */
function druidForm(u: Combatant, heroes: readonly Combatant[], tables: CombatTables): DruidForm {
  if (tankDruid(heroes, tables) === u) return 'urso';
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

/** Monta o combate da noite com a equipe viva e a onda sorteada. */
export function startCombat(s: GameState, config: SimulationConfig): GameState {
  const night = s.clock.dayNumber;
  let uid = 1;
  const heroes: Combatant[] = s.heroes.team
    .filter((h) => !h.dead)
    .map((h) => {
      const st = heroStats(h, config);
      return {
        uid: uid++,
        side: 'hero' as const,
        heroId: h.id,
        classId: h.classId,
        enemyId: null,
        name: h.name,
        rarity: h.rarity,
        maxHp: st.hp,
        hp: st.hp,
        attack: st.attack,
        defense: st.defense,
        speed: st.speed,
        bar: 0,
        charge: 0,
        shield: 0,
        form: null,
        summoned: false,
        regen: null,
        bleed: null,
      };
    });
  for (const h of heroes) {
    if (isDruid(h, config)) h.form = druidForm(h, heroes, config);
  }
  const { firstSpawnSeconds, spawnIntervalSeconds } = config.combat;
  const pending = s.defense.nextWave.map((w, i) => ({ ...w, in: firstSpawnSeconds + i * spawnIntervalSeconds }));
  const combat: CombatState = {
    night,
    heroes,
    enemies: [],
    pending,
    nextUid: uid,
    log: [],
    kills: 0,
    gold: 0,
    drops: 0,
    tavernDamage: 0,
  };
  return { ...s, defense: { ...s.defense, combat } };
}

function makeEnemy(uid: number, w: WaveEntry, night: number, summoned: boolean, tables: CombatTables): Combatant {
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
  };
}

/** Segundos até a unidade agir (null = sem alvo ou caída). */
function timeToAct(u: Combatant, c: CombatState, tables: CombatTables): number | null {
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
      u = { ...u, hp: Math.min(u.maxHp, u.hp + r.amount), regen: r.next };
    }
    if (u.bleed) {
      const b = tickEffect(u.bleed, t);
      u = { ...u, hp: Math.max(0, u.hp - b.amount), bleed: b.next };
    }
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

/** Estado mutável durante a resolução de um evento (cópias rasas feitas na entrada). */
interface Ctx {
  s: GameState;
  c: CombatState;
  tables: SimulationConfig;
  rng: Rng;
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
  ctx.c.log.push(entry);
  if (ctx.c.log.length > ctx.tables.combat.logSize) ctx.c.log.shift();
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
  const dmg = mitigate(attack * roll(ctx), target.defense, ctx.tables.combat.armor);
  target.hp = Math.max(0, target.hp - dmg);
  log(ctx, { kind: ability ? 'special' : 'hit', actor: attacker.name, target: target.name, amount: dmg, ability });
  if (!alive(target)) killEnemy(ctx, target, 'down');
  return dmg;
}

/** Inimigo derrotado (golpe ou sangramento): sai do combate, dá ouro e talvez um ingrediente. */
function killEnemy(ctx: Ctx, target: Combatant, kind: 'down' | 'bleed-down') {
  ctx.c.enemies = ctx.c.enemies.filter((e) => e !== target);
  ctx.c.kills += 1;
  ctx.s = { ...ctx.s, stats: { ...ctx.s.stats, enemiesDefeated: ctx.s.stats.enemiesDefeated + 1 } };
  log(ctx, { kind, actor: target.name });
  if (target.summoned || target.enemyId === null) return;
  const gold = ctx.tables.enemies[target.enemyId].gold;
  ctx.c.gold += gold;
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

function heroAct(ctx: Ctx, u: Combatant) {
  const cls = ctx.tables.classes[u.classId!];
  const special = cls.special;
  const target = ctx.c.enemies[0];
  if (special.id === 'forma') {
    const form = druidForm(u, ctx.c.heroes, ctx.tables);
    if (form !== u.form) {
      u.form = form;
      log(ctx, { kind: 'form', actor: u.name, ability: form === 'urso' ? 'Urso' : 'Tigre' });
    }
    const attack = effectiveStats(u, ctx.tables).attack;
    if (u.charge >= special.every && u.form === 'urso') {
      // Regeneração: renova a duração, sem acumular.
      const perSecond = u.maxHp * special.bear.perSecond * roll(ctx);
      u.regen = { perSecond, left: special.bear.seconds };
      u.charge = 0;
      log(ctx, { kind: 'regen', actor: u.name, amount: Math.round(perSecond * special.bear.seconds), ability: special.bear.name });
      return;
    }
    if (u.charge >= special.every && u.form === 'tigre' && target) {
      // Garras: ataque que deixa sangramento; soma com o que ainda falta sangrar.
      u.charge = 0;
      const dmg = hitEnemy(ctx, u, target, attack, special.tiger.name);
      if (alive(target)) {
        const rest = target.bleed ? target.bleed.perSecond * target.bleed.left : 0;
        const total = rest + dmg * special.tiger.bleed;
        target.bleed = { perSecond: total / special.tiger.seconds, left: special.tiger.seconds };
      }
      return;
    }
    if (target) hitEnemy(ctx, u, target, attack);
    return;
  }
  const attack = effectiveStats(u, ctx.tables).attack;
  const ready = u.charge >= special.every;
  if (ready && special.id === 'cura') {
    const down = ctx.c.heroes.find((h) => !alive(h));
    if (down) {
      down.hp = Math.min(down.maxHp, Math.max(1, Math.round(down.maxHp * special.revive * roll(ctx))));
      u.charge = 0;
      log(ctx, { kind: 'revive', actor: u.name, target: down.name, amount: down.hp, ability: special.name });
      return;
    }
    let hurt: Combatant | null = null;
    for (const h of ctx.c.heroes) {
      if (!alive(h) || h.hp >= h.maxHp * special.below) continue;
      if (!hurt || h.hp / h.maxHp < hurt.hp / hurt.maxHp) hurt = h;
    }
    if (hurt) {
      const before = hurt.hp;
      hurt.hp = Math.min(hurt.maxHp, hurt.hp + Math.round(hurt.maxHp * special.power * roll(ctx)));
      u.charge = 0;
      log(ctx, { kind: 'heal', actor: u.name, target: hurt.name, amount: hurt.hp - before, ability: special.name });
      return;
    }
    // Ninguém precisa de cura: ataca e guarda a carga.
  } else if (ready && special.id === 'escudo') {
    const amount = Math.round(u.maxHp * special.power * roll(ctx));
    for (const h of ctx.c.heroes) if (alive(h)) h.shield = Math.max(h.shield, amount);
    u.charge = 0;
    log(ctx, { kind: 'shield', actor: u.name, amount, ability: special.name });
    return;
  } else if (ready && special.id === 'golpe' && target) {
    u.charge = 0;
    hitEnemy(ctx, u, target, attack * special.power, special.name);
    return;
  }
  if (target) hitEnemy(ctx, u, target, attack);
}

function enemyAct(ctx: Ctx, u: Combatant) {
  const def = ctx.tables.enemies[u.enemyId!];
  const special = def.special;
  const living = ctx.c.heroes.filter(alive);
  if (special && u.charge >= special.every) {
    if (special.id === 'invocar' && ctx.c.enemies.length < ctx.tables.combat.maxEnemies) {
      u.charge = 0;
      const summon = ctx.tables.enemies[special.summon];
      const e = makeEnemy(ctx.c.nextUid++, { enemyId: summon.id, rarity: enemyRarity(summon, ctx.c.night) }, ctx.c.night, true, ctx.tables);
      ctx.c.enemies = [...ctx.c.enemies, e];
      log(ctx, { kind: 'summon', actor: u.name, target: e.name, ability: special.name });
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
    log: c0.log.slice(),
  };
  const ctx: Ctx = { s: state, c, tables: config, rng };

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
    c.enemies = [...c.enemies, makeEnemy(c.nextUid++, spawn, c.night, false, config)];
  } else if (best) {
    const u = best.u;
    u.bar = 0;
    u.charge += 1;
    if (u.side === 'hero') heroAct(ctx, u);
    else enemyAct(ctx, u);
  }
  return { ...ctx.s, defense: { ...ctx.s.defense, combat: c } };
}

/** Fim da noite (amanhecer): relatório, heróis caídos, bônus de vitória, receitas e nova onda. */
export function endCombat(s: GameState, config: SimulationConfig, rng: Rng): GameState {
  const c = s.defense.combat;
  const nextNight = s.clock.dayNumber;
  const nextWave = rollWave(nextNight, config, rng);
  if (!c) return { ...s, defense: { ...s.defense, nextWave } };

  const won = c.enemies.length === 0 && c.pending.length === 0;
  const bonus = won ? config.combat.victoryGold.base + config.combat.victoryGold.perNight * c.night : 0;
  const fallenIds = new Set(c.heroes.filter((u) => !alive(u)).map((u) => u.heroId));
  const nightsSurvived = s.defense.nightsSurvived + 1;
  const unlocked = config.combat.recipeUnlocks
    .filter((u) => u.night <= nightsSurvived && !s.knownRecipes.includes(u.recipeId))
    .map((u) => u.recipeId);
  const report: NightReport = {
    night: c.night,
    won,
    kills: c.kills,
    gold: c.gold + bonus,
    drops: c.drops,
    tavernDamage: c.tavernDamage,
    fallen: c.heroes.filter((u) => !alive(u)).map((u) => u.name),
    unlocked,
  };
  return {
    ...s,
    resources: { ...s.resources, gold: s.resources.gold + bonus },
    stats: { ...s.stats, totalGold: s.stats.totalGold + bonus },
    knownRecipes: [...s.knownRecipes, ...unlocked],
    heroes: {
      ...s.heroes,
      team: s.heroes.team.map((h) => (fallenIds.has(h.id) ? { ...h, dead: true } : h)),
    },
    defense: { ...s.defense, combat: null, lastReport: report, nightsSurvived, nextWave },
  };
}

/** Custo para reviver um herói caído. */
export function reviveCost(rarity: RarityId, tables: Pick<CombatTables, 'heroRarities'>): number {
  return tables.heroRarities[rarity].reviveCost;
}

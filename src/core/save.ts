/**
 * Serialização, migração e persistência do save.
 * Formato de export: Base64 de JSON (`SaveFile`).
 */
import { AREA_IDS, STARTING_AREA } from '../data/areas';
import { COMBAT, CUSTOMERS, HEROES, INVENTORY, MENU, STARTING_RECIPES } from '../data/balance';
import { ENEMIES, ENEMY_IDS } from '../data/enemies';
import {
  createDefense,
  rollWave,
  type Combatant,
  type CombatLogEntry,
  type CombatState,
  type DefenseState,
  type NightReport,
} from './combat';
import { createSeededRng } from './rng';
import { createUpgrades } from './upgrades';
import { UPGRADES, UPGRADE_IDS } from '../data/upgrades';
import { HERO_CLASS_IDS, HERO_STAT_IDS } from '../data/heroes';
import { createHeroes, type Hero, type HeroVisitor } from './heroes';
import { ITEMS, ITEM_IDS } from '../data/items';
import { RARITY_IDS } from '../data/rarities';
import { RECIPE_IDS } from '../data/recipes';
import type { ItemStack } from './inventory';
import { createMenu, createTavern } from './tavern';
import { createKitchen } from './kitchen';
import {
  GENERATOR_IDS,
  PHASE_IDS,
  RESOURCE_IDS,
  SCHEMA_VERSION,
  type GameState,
  type SchemaVersion,
} from './state';

/** Chave usada no localStorage. */
export const SAVE_STORAGE_KEY = 'hearth.save';

/** Envelope gravado no localStorage e exportado. */
export interface SaveFile {
  schemaVersion: SchemaVersion;
  /** Epoch em ms (Date.now()) do momento do save. */
  savedAt: number;
  state: GameState;
}

/** String Base64 de um `SaveFile` em JSON. Tipo nominal para não confundir com JSON cru. */
export type ExportString = string & { readonly __brand: 'HearthExport' };

export type LoadErrorCode =
  | 'empty'
  | 'invalid-base64'
  | 'invalid-json'
  | 'invalid-shape'
  | 'unsupported-version';

export type LoadResult =
  | { ok: true; save: SaveFile }
  | { ok: false; error: LoadErrorCode };

/** Abstração do armazenamento (localStorage na UI, memória nos testes). */
export interface SaveStorage {
  read(key: string): string | null;
  write(key: string, value: string): void;
  remove(key: string): void;
}

/** Armazenamento em memória (testes e fallback quando não há localStorage). */
export function createMemoryStorage(initial: Record<string, string> = {}): SaveStorage {
  const data = new Map(Object.entries(initial));
  return {
    read: (key) => data.get(key) ?? null,
    write: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
}

export function createSaveFile(state: GameState, savedAt: number): SaveFile {
  return { schemaVersion: SCHEMA_VERSION, savedAt, state };
}

export function serialize(state: GameState, savedAt: number): string {
  return JSON.stringify(createSaveFile(state, savedAt));
}

/** Faz parse, migra para o schema atual e valida a forma. */
export function deserialize(raw: string): LoadResult {
  if (raw.trim() === '') return { ok: false, error: 'empty' };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalid-json' };
  }
  return migrate(data);
}

/**
 * Migrações por versão de origem: cada uma leva um save da versão N para N+1.
 * Não há migração 1 → 2: por decisão do Luca, saves da Fase 1 são descartados
 * (o engine começa uma partida nova sem aviso; o import responde `unsupported-version`).
 * 2 → 3 (Bloco 2): mantém o progresso e acrescenta receitas, cardápio vazio, clientes e
 * contadores de venda. 3 → 4 (v0.2.2): cozinha com fila vazia. 4 → 5 (Bloco 3): heróis.
 * O herói garantido só vem para quem ainda está no Dia 1. 5 → 6 (Bloco 4): taverna com HP
 * cheio, heróis de pé e onda sorteada para a noite atual; quem está no meio da noite
 * termina a noite sem combate. As receitas já conhecidas continuam conhecidas.
 * 6 → 7 (Bloco 5): upgrades no nível 0; ouro total da partida começa no ouro de vendas já
 * registrado, inimigos derrotados em 0 e recrutas igual ao tamanho da equipe.
 * 7 → 8 (v0.2.6): unidades do combate ganham Regeneração e sangramento (vazios).
 */
const MIGRATIONS: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {
  2: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const stats = isRecord(state.stats) ? state.stats : {};
    return {
      ...data,
      schemaVersion: 3,
      state: {
        ...state,
        schemaVersion: 3,
        knownRecipes: [...STARTING_RECIPES],
        menu: createMenu(MENU),
        tavern: createTavern(CUSTOMERS),
        stats: { ...stats, customersPassed: 0, customersServed: 0, goldEarned: 0 },
      },
    };
  },
  4: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const clock = isRecord(state.clock) ? state.clock : {};
    // Quem já passou do Dia 1 não recebe o herói garantido do começo.
    const heroes = { ...createHeroes(HEROES), guaranteedDone: Number(clock.dayNumber) > 1 };
    return { ...data, schemaVersion: 5, state: { ...state, schemaVersion: 5, heroes } };
  },
  5: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const clock = isRecord(state.clock) ? state.clock : {};
    const heroes = isRecord(state.heroes) ? state.heroes : {};
    const night = Number.isInteger(clock.dayNumber) && Number(clock.dayNumber) >= 1 ? Number(clock.dayNumber) : 1;
    const seed = isNonNegativeInt(state.rngSeed) ? state.rngSeed : 0;
    const rng = createSeededRng(seed);
    const defense = createDefense(COMBAT, rollWave(night, { enemies: ENEMIES, combat: COMBAT }, rng.next));
    const withDead = (h: unknown) => (isRecord(h) ? { ...h, dead: false } : h);
    return {
      ...data,
      schemaVersion: 6,
      state: {
        ...state,
        schemaVersion: 6,
        rngSeed: rng.seed(),
        defense,
        heroes: {
          ...heroes,
          team: Array.isArray(heroes.team) ? heroes.team.map(withDead) : heroes.team,
          visitors: Array.isArray(heroes.visitors)
            ? heroes.visitors.map((v) => (isRecord(v) ? { ...v, hero: withDead(v.hero) } : v))
            : heroes.visitors,
        },
      },
    };
  },
  6: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const stats = isRecord(state.stats) ? state.stats : {};
    const heroes = isRecord(state.heroes) ? state.heroes : {};
    return {
      ...data,
      schemaVersion: 7,
      state: {
        ...state,
        schemaVersion: 7,
        upgrades: createUpgrades(),
        stats: {
          ...stats,
          totalGold: isNonNegativeInt(stats.goldEarned) ? stats.goldEarned : 0,
          enemiesDefeated: 0,
          heroesRecruited: Array.isArray(heroes.team) ? heroes.team.length : 0,
        },
      },
    };
  },
  7: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const defense = isRecord(state.defense) ? state.defense : {};
    const combat = isRecord(defense.combat) ? defense.combat : null;
    const withEffects = (list: unknown) =>
      Array.isArray(list) ? list.map((u) => (isRecord(u) ? { ...u, regen: null, bleed: null } : u)) : list;
    return {
      ...data,
      schemaVersion: 8,
      state: {
        ...state,
        schemaVersion: 8,
        defense: combat
          ? { ...defense, combat: { ...combat, heroes: withEffects(combat.heroes), enemies: withEffects(combat.enemies) } }
          : state.defense,
      },
    };
  },
  9: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const generators = isRecord(state.generators) ? state.generators : {};
    return {
      ...data,
      schemaVersion: 10,
      state: {
        ...state,
        schemaVersion: 10,
        collectionArea: STARTING_AREA,
        generators: Object.fromEntries(
          Object.entries(generators).map(([id, g]) => [
            id,
            isRecord(g) && Array.isArray(g.timers) ? { ...g, areas: g.timers.map(() => STARTING_AREA) } : g,
          ]),
        ),
      },
    };
  },
  8: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const heroes = isRecord(state.heroes) ? state.heroes : {};
    const noCredit = (h: unknown) => (isRecord(h) ? { ...h, mealCredit: false } : h);
    return {
      ...data,
      schemaVersion: 9,
      state: {
        ...state,
        schemaVersion: 9,
        heroes: isRecord(state.heroes)
          ? {
              ...heroes,
              team: Array.isArray(heroes.team) ? heroes.team.map(noCredit) : heroes.team,
              visitors: Array.isArray(heroes.visitors)
                ? heroes.visitors.map((v) => (isRecord(v) ? { ...v, hero: noCredit(v.hero) } : v))
                : heroes.visitors,
            }
          : state.heroes,
      },
    };
  },
  3: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const stats = isRecord(state.stats) ? state.stats : {};
    return {
      ...data,
      schemaVersion: 4,
      state: { ...state, schemaVersion: 4, kitchen: createKitchen(), stats: { ...stats, dishesCooked: 0 } },
    };
  },
};

/** Converte um save de qualquer versão conhecida para a atual. */
export function migrate(data: unknown): LoadResult {
  if (!isRecord(data)) return { ok: false, error: 'invalid-shape' };
  let current = data;
  let version = current.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: 'invalid-shape' };
  }
  if (version > SCHEMA_VERSION) return { ok: false, error: 'unsupported-version' };

  while (version < SCHEMA_VERSION) {
    const migration = MIGRATIONS[version];
    if (!migration) return { ok: false, error: 'unsupported-version' };
    current = migration(current);
    version += 1;
  }

  if (!isSaveFile(current)) return { ok: false, error: 'invalid-shape' };
  return { ok: true, save: pickSaveFile(current) };
}

/** Valida a forma de um objeto desconhecido como SaveFile da versão atual. */
export function isSaveFile(data: unknown): data is SaveFile {
  if (!isRecord(data)) return false;
  if (data.schemaVersion !== SCHEMA_VERSION || !isNonNegative(data.savedAt)) return false;

  const state = data.state;
  if (!isRecord(state) || state.schemaVersion !== SCHEMA_VERSION) return false;
  if (!isNonNegative(state.elapsedSeconds)) return false;
  if (typeof state.isPaused !== 'boolean') return false;
  if (!isNonNegativeInt(state.rngSeed) || state.rngSeed > 0xffffffff) return false;

  const { resources, generators, clock, inventory, stats, knownRecipes, menu, tavern, kitchen, heroes, defense, upgrades } =
    state;
  if (!isDefense(defense)) return false;
  if (!(AREA_IDS as readonly unknown[]).includes(state.collectionArea)) return false;
  if (
    !isRecord(upgrades) ||
    !UPGRADE_IDS.every((id) => isNonNegativeInt(upgrades[id]) && upgrades[id] <= UPGRADES[id].maxLevel)
  ) {
    return false;
  }
  if (
    !isRecord(heroes) ||
    !Array.isArray(heroes.team) ||
    heroes.team.length > HEROES.teamLimit ||
    !heroes.team.every(isHero) ||
    !Array.isArray(heroes.visitors) ||
    !heroes.visitors.every(
      (v) =>
        isRecord(v) &&
        isHero(v.hero) &&
        ['waiting', 'eating', 'ready'].includes(v.status as string) &&
        isNonNegative(v.timeLeft) &&
        isNonNegative(v.price) &&
        (v.dishId === null || (ITEM_IDS as readonly unknown[]).includes(v.dishId)),
    ) ||
    !isNonNegative(heroes.nextHeroIn) ||
    !isNonNegativeInt(heroes.nextId) ||
    typeof heroes.guaranteedDone !== 'boolean'
  ) {
    return false;
  }
  if (
    !isRecord(kitchen) ||
    !isNonNegative(kitchen.timeMultiplier) ||
    kitchen.timeMultiplier <= 0 ||
    !Array.isArray(kitchen.queue) ||
    !kitchen.queue.every(
      (o) =>
        isRecord(o) &&
        (RECIPE_IDS as readonly unknown[]).includes(o.recipeId) &&
        (RARITY_IDS as readonly unknown[]).includes(o.rarity) &&
        isNonNegative(o.remaining) &&
        Array.isArray(o.ingredients) &&
        o.ingredients.every(
          (i) =>
            isRecord(i) &&
            (ITEM_IDS as readonly unknown[]).includes(i.itemId) &&
            (RARITY_IDS as readonly unknown[]).includes(i.rarity) &&
            isNonNegativeInt(i.quantity),
        ),
    )
  ) {
    return false;
  }
  if (
    !Array.isArray(knownRecipes) ||
    !knownRecipes.every((id) => (RECIPE_IDS as readonly unknown[]).includes(id)) ||
    new Set(knownRecipes).size !== knownRecipes.length
  ) {
    return false;
  }
  if (
    !Array.isArray(menu) ||
    menu.length !== MENU.slots + (upgrades.cardapio as number) * UPGRADES.cardapio.perLevel ||
    !menu.every(
      (e) =>
        e === null ||
        (isRecord(e) &&
          knownRecipes.includes(e.recipeId) &&
          isNonNegative(e.priceFactor) &&
          e.priceFactor >= MENU.priceFactor.min &&
          e.priceFactor <= MENU.priceFactor.max),
    ) ||
    new Set(menu.filter(isRecord).map((e) => e.recipeId)).size !== menu.filter(isRecord).length
  ) {
    return false;
  }
  if (
    !isRecord(tavern) ||
    !isNonNegative(tavern.nextCustomerIn) ||
    !Array.isArray(tavern.diners) ||
    !tavern.diners.every(
      (d) =>
        isRecord(d) &&
        (ITEM_IDS as readonly unknown[]).includes(d.dishId) &&
        (RARITY_IDS as readonly unknown[]).includes(d.rarity) &&
        isNonNegative(d.price) &&
        isNonNegative(d.remaining),
    )
  ) {
    return false;
  }
  if (!isRecord(resources) || !RESOURCE_IDS.every((id) => isNonNegative(resources[id]))) {
    return false;
  }
  if (
    !isRecord(generators) ||
    !GENERATOR_IDS.every((id) => {
      const g = generators[id];
      return (
        isRecord(g) &&
        isNonNegativeInt(g.owned) &&
        typeof g.firstActionDone === 'boolean' &&
        Array.isArray(g.timers) &&
        g.timers.length === g.owned &&
        g.timers.every(isNonNegative) &&
        Array.isArray(g.areas) &&
        g.areas.length === g.owned &&
        g.areas.every((a) => (AREA_IDS as readonly unknown[]).includes(a))
      );
    })
  ) {
    return false;
  }
  if (
    !Array.isArray(inventory) ||
    inventory.length !== INVENTORY.slotCount ||
    !inventory.every((slot) => slot === null || isItemStack(slot))
  ) {
    return false;
  }
  if (
    !isRecord(stats) ||
    ![
      'itemsCollected',
      'itemsLost',
      'customersPassed',
      'customersServed',
      'goldEarned',
      'dishesCooked',
      'totalGold',
      'enemiesDefeated',
      'heroesRecruited',
    ].every((k) =>
      isNonNegativeInt(stats[k]),
    )
  ) {
    return false;
  }
  return (
    isRecord(clock) &&
    (PHASE_IDS as readonly unknown[]).includes(clock.phase) &&
    isNonNegative(clock.phaseRemaining) &&
    typeof clock.dayNumber === 'number' &&
    Number.isInteger(clock.dayNumber) &&
    clock.dayNumber >= 1
  );
}

function isHero(value: unknown): value is Hero {
  if (!isRecord(value)) return false;
  return (
    isNonNegativeInt(value.id) &&
    (HERO_CLASS_IDS as readonly unknown[]).includes(value.classId) &&
    (value.gender === 'm' || value.gender === 'f') &&
    typeof value.name === 'string' &&
    (RARITY_IDS as readonly unknown[]).includes(value.rarity) &&
    typeof value.hungry === 'boolean' &&
    typeof value.dead === 'boolean' &&
    typeof value.mealCredit === 'boolean' &&
    Array.isArray(value.modifiers) &&
    value.modifiers.every(
      (m) =>
        isRecord(m) &&
        typeof m.source === 'string' &&
        (HERO_STAT_IDS as readonly unknown[]).includes(m.stat) &&
        (m.flat === undefined || (typeof m.flat === 'number' && Number.isFinite(m.flat))) &&
        (m.percent === undefined || (typeof m.percent === 'number' && Number.isFinite(m.percent))),
    )
  );
}

function pickHero(h: Hero): Hero {
  return {
    id: h.id,
    classId: h.classId,
    gender: h.gender,
    name: h.name,
    rarity: h.rarity,
    modifiers: h.modifiers.map((m) => ({
      source: m.source,
      stat: m.stat,
      ...(m.flat !== undefined ? { flat: m.flat } : {}),
      ...(m.percent !== undefined ? { percent: m.percent } : {}),
    })),
    hungry: h.hungry,
    dead: h.dead,
    mealCredit: h.mealCredit,
  };
}

const isEnemyId = (v: unknown) => (ENEMY_IDS as readonly unknown[]).includes(v);
const isRarity = (v: unknown) => (RARITY_IDS as readonly unknown[]).includes(v);
const isWaveEntry = (w: unknown) => isRecord(w) && isEnemyId(w.enemyId) && isRarity(w.rarity);

function isCombatant(u: unknown): u is Combatant {
  return (
    isRecord(u) &&
    isNonNegativeInt(u.uid) &&
    (u.side === 'hero' || u.side === 'enemy') &&
    (u.heroId === null || isNonNegativeInt(u.heroId)) &&
    (u.classId === null || (HERO_CLASS_IDS as readonly unknown[]).includes(u.classId)) &&
    (u.enemyId === null || isEnemyId(u.enemyId)) &&
    (u.side === 'hero' ? u.classId !== null && u.heroId !== null : u.enemyId !== null) &&
    typeof u.name === 'string' &&
    isRarity(u.rarity) &&
    ['maxHp', 'hp', 'attack', 'defense', 'speed', 'bar', 'shield'].every((k) => isNonNegative(u[k])) &&
    isNonNegativeInt(u.charge) &&
    (u.form === null || u.form === 'urso' || u.form === 'tigre') &&
    typeof u.summoned === 'boolean' &&
    isEffect(u.regen) &&
    isEffect(u.bleed)
  );
}

function isEffect(e: unknown): boolean {
  return e === null || (isRecord(e) && isNonNegative(e.perSecond) && isNonNegative(e.left));
}

function isCombat(c: unknown): c is CombatState {
  return (
    isRecord(c) &&
    isNonNegativeInt(c.night) &&
    Array.isArray(c.heroes) &&
    c.heroes.every(isCombatant) &&
    Array.isArray(c.enemies) &&
    c.enemies.every(isCombatant) &&
    Array.isArray(c.pending) &&
    c.pending.every((p) => isWaveEntry(p) && isNonNegative((p as Record<string, unknown>).in)) &&
    isNonNegativeInt(c.nextUid) &&
    Array.isArray(c.log) &&
    c.log.every((e) => isRecord(e) && typeof e.kind === 'string' && typeof e.actor === 'string') &&
    isNonNegativeInt(c.kills) &&
    isNonNegative(c.gold) &&
    isNonNegativeInt(c.drops) &&
    isNonNegative(c.tavernDamage)
  );
}

function isReport(r: unknown): r is NightReport {
  return (
    isRecord(r) &&
    isNonNegativeInt(r.night) &&
    typeof r.won === 'boolean' &&
    isNonNegativeInt(r.kills) &&
    isNonNegative(r.gold) &&
    isNonNegativeInt(r.drops) &&
    isNonNegative(r.tavernDamage) &&
    Array.isArray(r.fallen) &&
    r.fallen.every((n) => typeof n === 'string') &&
    Array.isArray(r.unlocked) &&
    r.unlocked.every((id) => (RECIPE_IDS as readonly unknown[]).includes(id))
  );
}

function isDefense(d: unknown): d is DefenseState {
  return (
    isRecord(d) &&
    isNonNegative(d.tavernHp) &&
    isNonNegative(d.tavernMaxHp) &&
    d.tavernMaxHp > 0 &&
    d.tavernHp <= d.tavernMaxHp &&
    isNonNegativeInt(d.nightsSurvived) &&
    Array.isArray(d.nextWave) &&
    d.nextWave.every(isWaveEntry) &&
    (d.combat === null || isCombat(d.combat)) &&
    (d.lastReport === null || isReport(d.lastReport)) &&
    typeof d.defeated === 'boolean'
  );
}

function pickCombatant(u: Combatant): Combatant {
  return {
    uid: u.uid,
    side: u.side,
    heroId: u.heroId,
    classId: u.classId,
    enemyId: u.enemyId,
    name: u.name,
    rarity: u.rarity,
    maxHp: u.maxHp,
    hp: u.hp,
    attack: u.attack,
    defense: u.defense,
    speed: u.speed,
    bar: u.bar,
    charge: u.charge,
    shield: u.shield,
    form: u.form,
    summoned: u.summoned,
    regen: u.regen ? { perSecond: u.regen.perSecond, left: u.regen.left } : null,
    bleed: u.bleed ? { perSecond: u.bleed.perSecond, left: u.bleed.left } : null,
  };
}

function pickLog(e: CombatLogEntry): CombatLogEntry {
  return {
    kind: e.kind,
    actor: e.actor,
    ...(typeof e.target === 'string' ? { target: e.target } : {}),
    ...(typeof e.amount === 'number' ? { amount: e.amount } : {}),
    ...(typeof e.ability === 'string' ? { ability: e.ability } : {}),
    ...(typeof e.seconds === 'number' ? { seconds: e.seconds } : {}),
  };
}

function pickDefense(d: DefenseState): DefenseState {
  const c = d.combat;
  const r = d.lastReport;
  return {
    tavernHp: d.tavernHp,
    tavernMaxHp: d.tavernMaxHp,
    nightsSurvived: d.nightsSurvived,
    nextWave: d.nextWave.map((w) => ({ enemyId: w.enemyId, rarity: w.rarity })),
    combat: c
      ? {
          night: c.night,
          heroes: c.heroes.map(pickCombatant),
          enemies: c.enemies.map(pickCombatant),
          pending: c.pending.map((p) => ({ enemyId: p.enemyId, rarity: p.rarity, in: p.in })),
          nextUid: c.nextUid,
          log: c.log.map(pickLog),
          kills: c.kills,
          gold: c.gold,
          drops: c.drops,
          tavernDamage: c.tavernDamage,
        }
      : null,
    lastReport: r
      ? {
          night: r.night,
          won: r.won,
          kills: r.kills,
          gold: r.gold,
          drops: r.drops,
          tavernDamage: r.tavernDamage,
          fallen: [...r.fallen],
          unlocked: [...r.unlocked],
        }
      : null,
    defeated: d.defeated,
  };
}

function pickVisitor(v: HeroVisitor): HeroVisitor {
  return { hero: pickHero(v.hero), status: v.status, timeLeft: v.timeLeft, price: v.price, dishId: v.dishId };
}

function isItemStack(value: unknown): value is ItemStack {
  if (!isRecord(value)) return false;
  const { itemId, rarity, quantity } = value;
  return (
    (ITEM_IDS as readonly unknown[]).includes(itemId) &&
    (RARITY_IDS as readonly unknown[]).includes(rarity) &&
    ITEMS[itemId as ItemStack['itemId']].rarities.includes(rarity as ItemStack['rarity']) &&
    isNonNegativeInt(quantity) &&
    quantity >= 1 &&
    quantity <= INVENTORY.maxStack
  );
}

export function encodeExport(save: SaveFile): ExportString {
  const bytes = new TextEncoder().encode(JSON.stringify(save));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary) as ExportString;
}

export function decodeExport(payload: string): LoadResult {
  const clean = payload.replace(/\s+/g, '');
  if (clean === '') return { ok: false, error: 'empty' };
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean) || clean.length % 4 !== 0) {
    return { ok: false, error: 'invalid-base64' };
  }
  let json: string;
  try {
    const binary = atob(clean);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, error: 'invalid-base64' };
  }
  return deserialize(json);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isNonNegativeInt(value: unknown): value is number {
  return isNonNegative(value) && Number.isInteger(value);
}

/** Copia só os campos conhecidos, descartando lixo extra vindo de import. */
function pickSaveFile(save: SaveFile): SaveFile {
  const { state } = save;
  return {
    schemaVersion: SCHEMA_VERSION,
    savedAt: save.savedAt,
    state: {
      schemaVersion: SCHEMA_VERSION,
      resources: Object.fromEntries(
        RESOURCE_IDS.map((id) => [id, state.resources[id]]),
      ) as GameState['resources'],
      generators: Object.fromEntries(
        GENERATOR_IDS.map((id) => {
          const g = state.generators[id];
          return [id, { owned: g.owned, timers: [...g.timers], firstActionDone: g.firstActionDone, areas: [...g.areas] }];
        }),
      ) as GameState['generators'],
      collectionArea: state.collectionArea,
      inventory: state.inventory.map((slot) =>
        slot ? { itemId: slot.itemId, rarity: slot.rarity, quantity: slot.quantity } : null,
      ),
      clock: {
        phase: state.clock.phase,
        phaseRemaining: state.clock.phaseRemaining,
        dayNumber: state.clock.dayNumber,
      },
      isPaused: state.isPaused,
      rngSeed: state.rngSeed,
      knownRecipes: [...state.knownRecipes],
      menu: state.menu.map((e) => (e ? { recipeId: e.recipeId, priceFactor: e.priceFactor } : null)),
      tavern: {
        nextCustomerIn: state.tavern.nextCustomerIn,
        diners: state.tavern.diners.map((d) => ({
          dishId: d.dishId,
          rarity: d.rarity,
          price: d.price,
          remaining: d.remaining,
        })),
      },
      stats: {
        itemsCollected: state.stats.itemsCollected,
        itemsLost: state.stats.itemsLost,
        customersPassed: state.stats.customersPassed,
        customersServed: state.stats.customersServed,
        goldEarned: state.stats.goldEarned,
        dishesCooked: state.stats.dishesCooked,
        totalGold: state.stats.totalGold,
        enemiesDefeated: state.stats.enemiesDefeated,
        heroesRecruited: state.stats.heroesRecruited,
      },
      upgrades: Object.fromEntries(UPGRADE_IDS.map((id) => [id, state.upgrades[id]])) as GameState['upgrades'],
      heroes: {
        team: state.heroes.team.map(pickHero),
        visitors: state.heroes.visitors.map(pickVisitor),
        nextHeroIn: state.heroes.nextHeroIn,
        nextId: state.heroes.nextId,
        guaranteedDone: state.heroes.guaranteedDone,
      },
      defense: pickDefense(state.defense),
      kitchen: {
        timeMultiplier: state.kitchen.timeMultiplier,
        queue: state.kitchen.queue.map((o) => ({
          recipeId: o.recipeId,
          rarity: o.rarity,
          ingredients: o.ingredients.map((i) => ({ itemId: i.itemId, rarity: i.rarity, quantity: i.quantity })),
          remaining: o.remaining,
        })),
      },
      elapsedSeconds: state.elapsedSeconds,
    },
  };
}

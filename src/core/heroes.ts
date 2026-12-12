/**
 * Heróis: sorteio de quem aparece, stats com modificadores, visitas, recrutamento e upkeep.
 * Funções puras.
 *
 * Fluxo: durante o Dia aparece um herói de tempos em tempos. Ele espera um prato do
 * cardápio com uma tag que a classe gosta; se conseguir, come (e paga como um cliente)
 * e fica disponível para recrutar até a noite. Sem prato, vai embora depois de um tempo.
 * As tags dos pratos prontos no cardápio aumentam a chance das classes que gostam delas.
 * Na virada para a Noite, cada herói da equipe come 1 prato com uma tag que gosta e
 * paga o ouro de manutenção da raridade; quem fica sem passa a noite com fome
 * (−50% de ataque, aplicado como modificador).
 */
import type { ItemDef, ItemId, TagId } from '../data/items';
import {
  HERO_CLASS_IDS,
  HERO_STAT_IDS,
  type Gender,
  type HeroClassDef,
  type HeroClassId,
  type HeroRarityDef,
  type HeroStatId,
  type HeroStats,
} from '../data/heroes';
import { RARITY_IDS, type RarityDef, type RarityId } from '../data/rarities';
import type { RecipeDef, RecipeId } from '../data/recipes';
import { countItem, removeItem, type Inventory } from './inventory';
import { pickUniform, pickWeighted, type Rng } from './rng';
import { dishPrice, lowestStockRarity, type MenuEntry } from './tavern';

/** Ajuste de stat vindo de uma fonte externa (raridade, raça, equipamento, upgrade, fome...). */
export interface StatModifier {
  /** De onde vem (ex.: "raridade", "fome", futuramente "raça:orc", "equip:espada"). */
  source: string;
  stat: HeroStatId;
  /** Soma ao base. */
  flat?: number | undefined;
  /** Fração somada ao multiplicador (0.15 = +15%; -0.5 = −50%). */
  percent?: number | undefined;
}

export interface Hero {
  id: number;
  classId: HeroClassId;
  gender: Gender;
  name: string;
  rarity: RarityId;
  /** Modificadores permanentes (raridade hoje; raças e equipamentos depois). */
  modifiers: StatModifier[];
  /** Ficou sem o prato do upkeep: luta com fome esta noite. */
  hungry: boolean;
  /** Caiu em combate: não luta nem paga upkeep até ser revivido. */
  dead: boolean;
  /** Recém-recrutado: a refeição da visita paga o upkeep (prato e ouro) da 1ª noite. */
  mealCredit: boolean;
}

/** Herói visitando a taverna. */
export interface HeroVisitor {
  hero: Hero;
  /**
   * waiting = esperando um prato que goste no cardápio; ordered = com o prato, esperando o
   * atendimento; eating = comendo; ready = pode ser recrutado até a noite (libera o lugar).
   */
  status: 'waiting' | 'ordered' | 'eating' | 'ready';
  /** Segundos restantes de espera (waiting), de atendimento (ordered) ou de refeição (eating). */
  timeLeft: number;
  /** Senha na fila de atendimento (compartilhada com os clientes); 0 antes de pedir. */
  ticket: number;
  /** Ouro que paga ao terminar de comer. */
  price: number;
  /** Prato que está comendo (ou comeu). */
  dishId: ItemId | null;
}

export interface HeroesState {
  /** Equipe recrutada. */
  team: Hero[];
  visitors: HeroVisitor[];
  /** Segundos até a próxima chance de aparecer um herói (só corre de Dia). */
  nextHeroIn: number;
  /** Próximo id de herói. */
  nextId: number;
  /** O herói garantido do Dia 1 já apareceu. */
  guaranteedDone: boolean;
}

export interface HeroConfig {
  /** Primeira chance de herói no Dia, em segundos. */
  firstArrivalSeconds: number;
  /** Intervalo entre chances seguintes. */
  arrivalSeconds: number;
  /** Chance de um herói aparecer em cada oportunidade. */
  arrivalChance: number;
  /** Quanto um herói espera por um prato antes de ir embora. */
  waitSeconds: number;
  eatingSeconds: number;
  /** Peso extra da classe por tag que ela gosta presente no cardápio (base 1). */
  tagWeightBonus: number;
  teamLimit: number;
  /** Penalidade de ataque de quem passa a noite com fome. */
  hungryAttackPercent: number;
  /** Herói garantido do Dia 1 (gosta do prato inicial). */
  guaranteed: { classId: HeroClassId; rarity: RarityId };
}

export interface HeroTables {
  classes: Record<HeroClassId, HeroClassDef>;
  heroRarities: Record<RarityId, HeroRarityDef>;
  heroNames: Record<Gender, readonly string[]>;
  heroes: HeroConfig;
  rarities: Record<RarityId, RarityDef>;
  recipes: Record<RecipeId, RecipeDef>;
  items: Record<ItemId, ItemDef>;
}

export function createHeroes(config: HeroConfig): HeroesState {
  return { team: [], visitors: [], nextHeroIn: config.firstArrivalSeconds, nextId: 1, guaranteedDone: false };
}

/** Modificadores de raridade de um herói novo. */
export function rarityModifiers(rarity: RarityId, tables: Pick<HeroTables, 'heroRarities'>): StatModifier[] {
  const bonus = tables.heroRarities[rarity].statBonus;
  if (bonus === 0) return [];
  return HERO_STAT_IDS.filter((s) => s !== 'speed').map((stat) => ({ source: 'raridade', stat, percent: bonus }));
}

/** Modificadores temporários do momento (fome). */
export function situationalModifiers(hero: Hero, config: HeroConfig): StatModifier[] {
  return hero.hungry ? [{ source: 'fome', stat: 'attack', percent: config.hungryAttackPercent }] : [];
}

/** Stats finais = (base + soma dos flat) × (1 + soma dos percent), por stat. */
export function computeStats(base: HeroStats, modifiers: readonly StatModifier[]): HeroStats {
  const out = {} as HeroStats;
  for (const stat of HERO_STAT_IDS) {
    let flat = 0;
    let percent = 0;
    for (const m of modifiers) {
      if (m.stat !== stat) continue;
      flat += m.flat ?? 0;
      percent += m.percent ?? 0;
    }
    const value = (base[stat] + flat) * Math.max(0, 1 + percent);
    out[stat] = stat === 'speed' ? Math.round(value * 100) / 100 : Math.round(value);
  }
  return out;
}

export function heroStats(hero: Hero, tables: Pick<HeroTables, 'classes' | 'heroes'>): HeroStats {
  return computeStats(tables.classes[hero.classId].base, [
    ...hero.modifiers,
    ...situationalModifiers(hero, tables.heroes),
  ]);
}

/** Tags dos pratos prontos no cardápio. */
export function menuTags(
  inventory: readonly Inventory[number][],
  menu: readonly (MenuEntry | null)[],
  tables: Pick<HeroTables, 'recipes' | 'items'>,
): Set<TagId> {
  const tags = new Set<TagId>();
  for (const e of menu) {
    if (!e) continue;
    const dish = tables.recipes[e.recipeId].dishId;
    if (countItem(inventory, dish) > 0) for (const t of tables.items[dish].tags) tags.add(t);
  }
  return tags;
}

/** Peso de cada classe: 1 + bônus × (tags que ela gosta presentes no cardápio). */
export function classWeights(tags: ReadonlySet<TagId>, tables: Pick<HeroTables, 'classes' | 'heroes'>) {
  return HERO_CLASS_IDS.map((id) => ({
    value: id,
    weight: 1 + tables.heroes.tagWeightBonus * tables.classes[id].likes.filter((t) => tags.has(t)).length,
  }));
}

/** Cria um herói novo (classe e raridade dadas). */
export function makeHero(
  id: number,
  classId: HeroClassId,
  rarity: RarityId,
  rng: Rng,
  tables: Pick<HeroTables, 'heroRarities' | 'heroNames'>,
): Hero {
  const gender: Gender = rng() < 0.5 ? 'm' : 'f';
  return {
    id,
    classId,
    gender,
    name: pickUniform(rng, tables.heroNames[gender]),
    rarity,
    modifiers: rarityModifiers(rarity, tables),
    hungry: false,
    dead: false,
    mealCredit: false,
  };
}

/**
 * Oportunidade de herói: devolve o visitante que chegou (ou null).
 * A primeira oportunidade da partida (Dia 1, se o jogador não pular a noite antes) sempre
 * traz o herói garantido, que espera até a noite.
 */
export function rollHeroArrival(
  heroes: HeroesState,
  inventory: readonly Inventory[number][],
  menu: readonly (MenuEntry | null)[],
  phaseRemaining: number,
  tables: HeroTables,
  rng: Rng,
): HeroesState {
  const cfg = tables.heroes;
  const next = { ...heroes, nextHeroIn: cfg.arrivalSeconds };
  if (!heroes.guaranteedDone) {
    const hero = makeHero(heroes.nextId, cfg.guaranteed.classId, cfg.guaranteed.rarity, rng, tables);
    return {
      ...next,
      nextId: heroes.nextId + 1,
      guaranteedDone: true,
      visitors: [
        ...heroes.visitors,
        { hero, status: 'waiting', timeLeft: phaseRemaining, price: 0, dishId: null, ticket: 0 },
      ],
    };
  }
  if (rng() >= cfg.arrivalChance) return next;
  const classId = pickWeighted(rng, classWeights(menuTags(inventory, menu, tables), tables));
  const rarity = pickWeighted(
    rng,
    RARITY_IDS.map((r) => ({ value: r, weight: tables.rarities[r].dropWeight })),
  );
  const hero = makeHero(heroes.nextId, classId, rarity, rng, tables);
  return {
    ...next,
    nextId: heroes.nextId + 1,
    visitors: [
      ...heroes.visitors,
      { hero, status: 'waiting', timeLeft: cfg.waitSeconds, price: 0, dishId: null, ticket: 0 },
    ],
  };
}

/** Menu entries com estoque cujo prato tem alguma tag que a classe gosta. */
function likedEntries(
  inventory: readonly Inventory[number][],
  menu: readonly (MenuEntry | null)[],
  classId: HeroClassId,
  tables: HeroTables,
): MenuEntry[] {
  const likes = tables.classes[classId].likes;
  return menu.filter((e): e is MenuEntry => {
    if (!e) return false;
    const recipe = tables.recipes[e.recipeId];
    return (
      tables.items[recipe.dishId].tags.some((t) => likes.includes(t)) &&
      lowestStockRarity(inventory, recipe, tables.rarities) !== null
    );
  });
}

/**
 * Serve os heróis que estão esperando, se o cardápio tiver um prato que eles gostam.
 * Determinístico (primeiro prato válido do cardápio, raridade mais baixa): não usa RNG.
 */
export function seatWaitingHeroes(
  heroes: HeroesState,
  inventory: Inventory,
  menu: readonly (MenuEntry | null)[],
  tables: HeroTables,
  firstTicket: number,
  serviceSeconds: number,
): { heroes: HeroesState; inventory: Inventory; nextTicket: number } {
  let inv = inventory;
  let changed = false;
  let ticket = firstTicket;
  const visitors = heroes.visitors.map((v) => {
    if (v.status !== 'waiting') return v;
    const entry = likedEntries(inv, menu, v.hero.classId, tables)[0];
    if (!entry) return v;
    const recipe = tables.recipes[entry.recipeId];
    const rarity = lowestStockRarity(inv, recipe, tables.rarities)!;
    inv = removeItem(inv, recipe.dishId, rarity, 1)!;
    changed = true;
    return {
      ...v,
      // Pegou o prato: entra na fila de atendimento (como os clientes).
      status: 'ordered' as const,
      timeLeft: serviceSeconds,
      ticket: ticket++,
      price: dishPrice(recipe, rarity, entry.priceFactor),
      dishId: recipe.dishId,
    };
  });
  return changed
    ? { heroes: { ...heroes, visitors }, inventory: inv, nextTicket: ticket }
    : { heroes, inventory, nextTicket: firstTicket };
}

/** Taxa para recrutar um herói. */
export function recruitFee(hero: Hero, tables: Pick<HeroTables, 'heroRarities'>): number {
  return tables.heroRarities[hero.rarity].recruitFee;
}

export interface UpkeepResult {
  team: Hero[];
  inventory: Inventory;
  gold: number;
  /** Heróis que ficaram com fome. */
  hungry: number;
}

/**
 * Upkeep da virada para a Noite: cada herói de pé, na ordem da equipe, come 1 prato com uma
 * tag que gosta (raridade mais baixa primeiro) e paga o ouro da raridade. Faltando
 * prato ou ouro, passa a noite com fome. O ouro só é cobrado de quem comeu.
 * Recém-recrutado (`mealCredit`) já está pago pela refeição da visita: não come nem paga.
 */
export function applyUpkeep(
  team: readonly Hero[],
  inventory: Inventory,
  gold: number,
  tables: HeroTables,
): UpkeepResult {
  let inv = inventory;
  let g = gold;
  let hungry = 0;
  const dishes = Object.values(tables.items).filter((i) => i.kind === 'dish');
  const next = team.map((hero) => {
    if (hero.dead) return hero.hungry ? { ...hero, hungry: false } : hero;
    if (hero.mealCredit) return { ...hero, hungry: false, mealCredit: false };
    const likes = tables.classes[hero.classId].likes;
    const fee = tables.heroRarities[hero.rarity].goldUpkeep;
    const options = dishes
      .filter((d) => d.tags.some((t) => likes.includes(t)))
      .flatMap((d) => d.rarities.filter((r) => countItem(inv, d.id, r) > 0).map((r) => ({ id: d.id, r })))
      .sort((a, b) => tables.rarities[a.r].tier - tables.rarities[b.r].tier);
    const pick = options[0];
    if (!pick || g < fee) {
      hungry++;
      return { ...hero, hungry: true };
    }
    inv = removeItem(inv, pick.id, pick.r, 1)!;
    g -= fee;
    return { ...hero, hungry: false };
  });
  return { team: next, inventory: inv, gold: g, hungry };
}

/** Chegada de heróis: sorteio de classe e raridade, criação, refeição da visita e taxa. */
import type { TagId } from '../../data/items';
import { HERO_CLASS_IDS, type Gender, type HeroClassId } from '../../data/heroes';
import { RARITY_IDS, type RarityId } from '../../data/rarities';
import { countItem, removeItem, type Inventory } from '../inventory';
import { pickUniform, pickWeighted, type Rng } from '../rng';
import { dishPrice, recommendedPrice, lowestStockRarity, type MenuEntry } from '../tavern';
import { emptyEquipment } from '../equipment';
import { rollPotential } from './potential';
import { neutralPotential } from './stats';
import type { Hero, HeroTables, HeroesState } from './types';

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

/** Nomes em uso na equipe e entre os visitantes. */
export function namesInUse({ team, visitors }: Pick<HeroesState, 'team' | 'visitors'>): Set<string> {
  return new Set([...team, ...visitors.map((v) => v.hero)].map((h) => h.name));
}

/** Cria um herói novo (classe e raridade dadas), com Potencial neutro e um nome que não esteja em `taken`. */
export function makeHero(
  id: number,
  classId: HeroClassId,
  rarity: RarityId,
  rng: Rng,
  tables: Pick<HeroTables, 'heroNames' | 'statRules'>,
  taken?: ReadonlySet<string>,
): Hero {
  const gender: Gender = rng() < 0.5 ? 'm' : 'f';
  const names = tables.heroNames[gender];
  const free = names.filter((n) => !taken?.has(n));
  return {
    id,
    classId,
    gender,
    name: pickUniform(rng, free.length > 0 ? free : names),
    rarity,
    potential: neutralPotential(tables.statRules),
    level: 1,
    xp: 0,
    talents: [],
    equipment: emptyEquipment(),
    hungry: false,
    dead: false,
    mealCredit: false,
  };
}

/** Herói que aparece para recrutar: como `makeHero`, com o Potencial sorteado. */
export function makeRecruitableHero(
  id: number,
  classId: HeroClassId,
  rarity: RarityId,
  rng: Rng,
  tables: Pick<HeroTables, 'heroNames' | 'statRules' | 'potential'>,
  taken?: ReadonlySet<string>,
): Hero {
  const hero = makeHero(id, classId, rarity, rng, tables, taken);
  return { ...hero, potential: rollPotential(rng, tables.statRules, tables.potential) };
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
  const taken = namesInUse(heroes);
  if (!heroes.guaranteedDone) {
    const hero = makeRecruitableHero(heroes.nextId, cfg.guaranteed.classId, cfg.guaranteed.rarity, rng, tables, taken);
    return {
      ...next,
      nextId: heroes.nextId + 1,
      guaranteedDone: true,
      visitors: [
        ...heroes.visitors,
        { hero, status: 'waiting', timeLeft: phaseRemaining, price: 0, dishId: null, ticket: 0, overnight: false },
      ],
    };
  }
  if (rng() >= cfg.arrivalChance) return next;
  const classId = pickWeighted(rng, classWeights(menuTags(inventory, menu, tables), tables));
  const rarity = pickWeighted(
    rng,
    RARITY_IDS.map((r) => ({ value: r, weight: tables.rarities[r].dropWeight })),
  );
  const hero = makeRecruitableHero(heroes.nextId, classId, rarity, rng, tables, taken);
  return {
    ...next,
    nextId: heroes.nextId + 1,
    visitors: [
      ...heroes.visitors,
      { hero, status: 'waiting', timeLeft: cfg.waitSeconds, price: 0, dishId: null, ticket: 0, overnight: false },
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
  reputationLevel = 0,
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
      price: dishPrice(rarity, entry, recommendedPrice(recipe, rarity, reputationLevel, tables.reputation)),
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

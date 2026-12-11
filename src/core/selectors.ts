/**
 * Seletores: visões derivadas do estado prontas para a UI exibir.
 * Toda conta (custo, se dá para comprar, ocupação do estoque) fica aqui, não nos componentes.
 */
import type { ItemId } from '../data/items';
import type { RarityId } from '../data/rarities';
import type { RecipeId } from '../data/recipes';
import { getGeneratorCost } from './generators';
import type { ClockConfig } from './clock';
import { countItem, countUsedSlots, type Inventory } from './inventory';
import { dishRarities, maxCookTimes } from './kitchen';
import { classWeights, heroStats, menuTags, recruitFee, type Hero } from './heroes';
import type { HeroStats } from '../data/heroes';
import { dishPrice, entryChance } from './tavern';
import type { SimulationConfig } from './loop';
import {
  GENERATOR_IDS,
  type GameSnapshot,
  type GeneratorId,
  type PhaseId,
  type ResourceId,
} from './state';

export interface GeneratorView {
  id: GeneratorId;
  name: string;
  owned: number;
  /** Custo da próxima unidade. */
  nextCost: number;
  costResource: ResourceId;
  /** Há recurso suficiente para comprar a próxima unidade. */
  affordable: boolean;
  /** O gerador está trabalhando agora (fase certa e jogo não pausado). */
  active: boolean;
  /** Nomes dos itens que ele traz. */
  outputNames: string[];
  /** Segundos até a próxima entrega (menor temporizador), arredondados para cima; null sem unidades. */
  nextDeliveryIn: number | null;
}

export interface ClockView {
  phase: PhaseId;
  /** Segundos restantes inteiros, arredondados para cima (30 → 1). */
  secondsRemaining: number;
  /** Fração já decorrida da fase atual, de 0 a 1. */
  progress: number;
  dayNumber: number;
  isPaused: boolean;
  /** Pular para a Noite está disponível. */
  canSkipToNight: boolean;
}

export interface SlotView {
  index: number;
  itemId: ItemId;
  name: string;
  rarity: RarityId;
  rarityName: string;
  quantity: number;
  /** Nomes de exibição das tags (ex.: "Terroso"). */
  tags: string[];
}

export interface InventoryView {
  /** Um item por slot; `null` = slot vazio. */
  slots: (SlotView | null)[];
  used: number;
  capacity: number;
  maxStack: number;
  itemsLost: number;
}

export function selectGenerators(state: GameSnapshot, config: SimulationConfig): GeneratorView[] {
  return GENERATOR_IDS.map((id) => {
    const cfg = config.generators[id];
    const gen = state.generators[id];
    const nextCost = getGeneratorCost(cfg, gen.owned);
    const minTimer = gen.timers.length > 0 ? Math.min(...gen.timers) : null;
    return {
      id,
      name: cfg.name,
      owned: gen.owned,
      nextCost,
      costResource: cfg.costResource,
      affordable: state.resources[cfg.costResource] >= nextCost,
      active: !state.isPaused && cfg.activePhases.includes(state.clock.phase),
      outputNames: cfg.outputs.map((item) => config.items[item].name),
      nextDeliveryIn: minTimer === null ? null : Math.max(0, Math.ceil(minTimer - 1e-9)),
    };
  });
}

export function selectClock(state: GameSnapshot, config: ClockConfig): ClockView {
  const { phase, phaseRemaining, dayNumber } = state.clock;
  const duration = config.phases[phase].durationSeconds;
  const progress = duration > 0 ? 1 - phaseRemaining / duration : 1;
  return {
    phase,
    secondsRemaining: Math.max(0, Math.ceil(phaseRemaining - 1e-9)),
    progress: Math.min(1, Math.max(0, progress)),
    dayNumber,
    isPaused: state.isPaused,
    canSkipToNight: phase === 'day',
  };
}

export function selectInventory(state: GameSnapshot, config: SimulationConfig): InventoryView {
  return {
    slots: state.inventory.map((slot, index) => {
      if (!slot) return null;
      const item = config.items[slot.itemId];
      return {
        index,
        itemId: slot.itemId,
        name: item.name,
        rarity: slot.rarity,
        rarityName: config.rarities[slot.rarity].name,
        quantity: slot.quantity,
        tags: item.tags.map((t) => config.tags[t].name),
      };
    }),
    used: countUsedSlots(state.inventory),
    capacity: config.inventory.slotCount,
    maxStack: config.inventory.maxStack,
    itemsLost: state.stats.itemsLost,
  };
}

export interface RequirementView {
  name: string;
  quantity: number;
  /** Raridades aceitas, por nome. */
  rarityNames: string[];
  /** Maior quantidade disponível numa única raridade aceita. */
  have: number;
}

export interface CookOptionView {
  rarity: RarityId;
  rarityName: string;
  requirements: RequirementView[];
  canCook: boolean;
  /** Motivo de não poder cozinhar. */
  blocker: 'missing-ingredients' | 'queue-full' | null;
  /** Lotes que dá para pedir agora (ex.: [1, 5, 10]); só os que cabem nos ingredientes e na fila. */
  batches: number[];
  /** Faixa de tempo de preparo de 1 prato, em segundos (já com o multiplicador da cozinha). */
  cookSeconds: { min: number; max: number };
  /** Unidades desse prato (nessa raridade) no estoque. */
  inStock: number;
}

export interface RecipeView {
  recipeId: RecipeId;
  name: string;
  /** Nomes de exibição das tags (ex.: "Terroso"). */
  tags: string[];
  options: CookOptionView[];
}

export function selectKitchen(state: GameSnapshot, config: SimulationConfig): RecipeView[] {
  return state.knownRecipes.map((recipeId) => {
    const recipe = config.recipes[recipeId];
    return {
      recipeId,
      name: recipe.name,
      tags: config.items[recipe.dishId].tags.map((t) => config.tags[t].name),
      options: dishRarities(recipe).map((rarity) => {
        const queueSpace = config.cooking.queueLimit - state.kitchen.queue.length;
        const sizes = [1, ...config.cooking.batchSizes];
        const possible = maxCookTimes(state.inventory as Inventory, recipe, rarity, config.rarities, Math.max(...sizes));
        const batches = sizes.filter((n) => n <= possible && n <= queueSpace);
        const range = config.cooking.secondsByRarity[rarity];
        const m = state.kitchen.timeMultiplier;
        return {
          rarity,
          rarityName: config.rarities[rarity].name,
          requirements: recipe.requirements.map((req, index) => {
            const accepted =
              recipe.rarity.kind === 'fromRequirement' && recipe.rarity.index === index
                ? [rarity]
                : [...req.rarities];
            return {
              name: config.items[req.itemId].name,
              quantity: req.quantity,
              rarityNames: accepted.map((r) => config.rarities[r].name),
              have: Math.max(0, ...accepted.map((r) => countItem(state.inventory, req.itemId, r))),
            };
          }),
          canCook: batches.length > 0,
          blocker: batches.length > 0 ? null : possible === 0 ? 'missing-ingredients' : 'queue-full',
          batches,
          cookSeconds: { min: range.min * m, max: range.max * m },
          inStock: countItem(state.inventory, recipe.dishId, rarity),
        };
      }),
    };
  });
}

export interface MenuSlotView {
  index: number;
  recipeId: RecipeId | null;
  name: string | null;
  priceFactor: number;
  /** Chance de um cliente entrar por este prato (0–1). */
  entryChance: number;
  /** Preço cobrado em cada raridade do prato. */
  prices: { rarity: RarityId; rarityName: string; price: number }[];
  /** Unidades prontas no estoque (todas as raridades). */
  inStock: number;
}

export interface MenuView {
  slots: MenuSlotView[];
  /** Receitas conhecidas que podem entrar em cada slot (as que não estão em outro slot). */
  /** Receitas conhecidas com quantos pratos prontos há; só as com estoque podem entrar num slot novo. */
  choices: { recipeId: RecipeId; name: string; inStock: number }[];
  priceFactor: { min: number; max: number; step: number };
}

export function selectMenu(state: GameSnapshot, config: SimulationConfig): MenuView {
  return {
    slots: state.menu.map((entry, index) => {
      if (!entry) {
        return { index, recipeId: null, name: null, priceFactor: 1, entryChance: 0, prices: [], inStock: 0 };
      }
      const recipe = config.recipes[entry.recipeId];
      return {
        index,
        recipeId: entry.recipeId,
        name: recipe.name,
        priceFactor: entry.priceFactor,
        entryChance: entryChance(entry.priceFactor, config.customers),
        prices: dishRarities(recipe).map((rarity) => ({
          rarity,
          rarityName: config.rarities[rarity].name,
          price: dishPrice(recipe, rarity, entry.priceFactor),
        })),
        inStock: countItem(state.inventory, recipe.dishId),
      };
    }),
    choices: state.knownRecipes.map((recipeId) => ({
      recipeId,
      name: config.recipes[recipeId].name,
      inStock: countItem(state.inventory, config.recipes[recipeId].dishId),
    })),
    priceFactor: {
      min: config.menu.priceFactor.min,
      max: config.menu.priceFactor.max,
      step: config.menu.priceFactor.step,
    },
  };
}

export interface TavernView {
  /** Segundos até o próximo cliente passar (arredondado para cima); null à noite. */
  nextCustomerIn: number | null;
  diners: { name: string; rarityName: string; price: number; secondsLeft: number }[];
  customersPassed: number;
  customersServed: number;
  goldEarned: number;
  /** Há algum prato do cardápio com estoque. */
  menuHasStock: boolean;
}

export function selectTavern(state: GameSnapshot, config: SimulationConfig): TavernView {
  return {
    nextCustomerIn:
      state.clock.phase === 'day' ? Math.max(0, Math.ceil(state.tavern.nextCustomerIn - 1e-9)) : null,
    diners: state.tavern.diners.map((d) => ({
      name: config.items[d.dishId].name,
      rarityName: config.rarities[d.rarity].name,
      price: d.price,
      secondsLeft: Math.max(0, Math.ceil(d.remaining - 1e-9)),
    })),
    customersPassed: state.stats.customersPassed,
    customersServed: state.stats.customersServed,
    goldEarned: state.stats.goldEarned,
    menuHasStock: state.menu.some(
      (e) => e !== null && countItem(state.inventory, config.recipes[e.recipeId].dishId) > 0,
    ),
  };
}

export interface CookOrderView {
  index: number;
  name: string;
  rarity: RarityId;
  rarityName: string;
  /** O primeiro da fila é o que está no fogo. */
  cooking: boolean;
  /** Pronto, mas sem espaço no estoque. */
  waitingSpace: boolean;
  /** Segundos restantes (arredondados para cima). */
  secondsLeft: number;
}

export interface KitchenQueueView {
  orders: CookOrderView[];
  limit: number;
  /** Segundos até a fila toda terminar. */
  totalSecondsLeft: number;
}

export function selectKitchenQueue(state: GameSnapshot, config: SimulationConfig): KitchenQueueView {
  const orders = state.kitchen.queue.map((o, index) => ({
    index,
    name: config.recipes[o.recipeId].name,
    rarity: o.rarity,
    rarityName: config.rarities[o.rarity].name,
    cooking: index === 0,
    waitingSpace: index === 0 && o.remaining <= 1e-9,
    secondsLeft: Math.max(0, Math.ceil(o.remaining - 1e-9)),
  }));
  return {
    orders,
    limit: config.cooking.queueLimit,
    totalSecondsLeft: Math.ceil(state.kitchen.queue.reduce((n, o) => n + o.remaining, 0) - 1e-9),
  };
}

export interface HeroCardView {
  id: number;
  name: string;
  className: string;
  roleText: string;
  rarity: RarityId;
  rarityName: string;
  /** Tags que a classe gosta, por nome. */
  likes: string[];
  /** Stats finais (base + modificadores). */
  stats: HeroStats;
}

export interface TeamHeroView extends HeroCardView {
  hungry: boolean;
  goldUpkeep: number;
}

export interface VisitorView extends HeroCardView {
  status: 'waiting' | 'eating' | 'ready';
  /** Segundos de espera ou refeição restantes (null quando pronto). */
  secondsLeft: number | null;
  dishName: string | null;
  fee: number;
  canRecruit: boolean;
  blocker: 'team-full' | 'gold' | null;
}

export interface HeroesView {
  team: TeamHeroView[];
  teamLimit: number;
  visitors: VisitorView[];
  /** Segundos até a próxima chance de herói; null à noite. */
  nextHeroIn: number | null;
  /** Chance de cada classe se um herói aparecer agora (guiada pelas tags do cardápio). */
  classOdds: { className: string; chance: number }[];
  /** Upkeep da próxima noite: pratos e ouro necessários. */
  upkeep: { dishes: number; gold: number };
}

function heroCard(hero: Hero, config: SimulationConfig): HeroCardView {
  const cls = config.classes[hero.classId];
  return {
    id: hero.id,
    name: hero.name,
    className: cls.names[hero.gender],
    roleText: cls.roleText,
    rarity: hero.rarity,
    rarityName: config.rarities[hero.rarity].name,
    likes: cls.likes.map((t) => config.tags[t].name),
    stats: heroStats(hero, config),
  };
}

export function selectHeroes(state: GameSnapshot, config: SimulationConfig): HeroesView {
  const { team, visitors } = state.heroes;
  const full = team.length >= config.heroes.teamLimit;
  const weights = classWeights(menuTags(state.inventory, state.menu, config), config);
  const total = weights.reduce((n, w) => n + w.weight, 0);
  return {
    team: team.map((h) => ({
      ...heroCard(h, config),
      hungry: h.hungry,
      goldUpkeep: config.heroRarities[h.rarity].goldUpkeep,
    })),
    teamLimit: config.heroes.teamLimit,
    visitors: visitors.map((v) => {
      const fee = recruitFee(v.hero, config);
      const blocker = full ? 'team-full' : state.resources.gold < fee ? 'gold' : null;
      return {
        ...heroCard(v.hero, config),
        status: v.status,
        secondsLeft: v.status === 'ready' ? null : Math.max(0, Math.ceil(v.timeLeft - 1e-9)),
        dishName: v.dishId ? config.items[v.dishId].name : null,
        fee,
        canRecruit: v.status === 'ready' && blocker === null,
        blocker: v.status === 'ready' ? blocker : null,
      };
    }),
    nextHeroIn: state.clock.phase === 'day' ? Math.max(0, Math.ceil(state.heroes.nextHeroIn - 1e-9)) : null,
    classOdds: weights.map((w) => ({
      className: config.classes[w.value].names.m,
      chance: total > 0 ? w.weight / total : 0,
    })),
    upkeep: {
      dishes: team.length,
      gold: team.reduce((n, h) => n + config.heroRarities[h.rarity].goldUpkeep, 0),
    },
  };
}

/** Seletores da Cozinha: receitas que dá para preparar e fila de preparo. */
import type { ItemId } from '../../data/items';
import type { RarityId } from '../../data/rarities';
import type { RecipeId } from '../../data/recipes';
import { countItem, type Inventory } from '../inventory';
import { dishRarities, maxCookTimes } from '../kitchen';
import type { SimulationConfig } from '../loop';
import type { GameSnapshot } from '../state';

export interface RequirementView {
  itemId: ItemId;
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
        const possible = maxCookTimes(
          state.inventory as Inventory,
          recipe,
          rarity,
          config.rarities,
          Math.max(...sizes),
        );
        const batches = sizes.filter((n) => n <= possible && n <= queueSpace);
        const range = config.cooking.secondsByRarity[rarity];
        const m = state.kitchen.timeMultiplier;
        return {
          rarity,
          rarityName: config.rarities[rarity].name,
          requirements: recipe.requirements.map((req, index) => {
            const accepted =
              recipe.rarity.kind === 'fromRequirement' && recipe.rarity.index === index ? [rarity] : [...req.rarities];
            return {
              itemId: req.itemId,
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

export interface CookOrderView {
  index: number;
  recipeId: RecipeId;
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
    recipeId: o.recipeId,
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

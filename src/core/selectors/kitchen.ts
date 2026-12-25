/** Seletores da Cozinha: receitas que dá para preparar e filas de preparo (pratos e bebidas). */
import type { ItemId } from '../../data/items';
import type { RarityId } from '../../data/rarities';
import type { RecipeId } from '../../data/recipes';
import { countItem, type Inventory } from '../inventory';
import { dishRarities, maxCookTimes, queueLimit, queueLines, queueOf, type KitchenQueueId } from '../kitchen';
import { effectiveConfig } from '../upgrades';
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

/** Receitas conhecidas de uma categoria (pratos ou bebidas), com o que dá para preparar. */
export function selectKitchen(
  state: GameSnapshot,
  config: SimulationConfig,
  category: KitchenQueueId = 'dish',
): RecipeView[] {
  const queue = queueOf(state.kitchen, category);
  const limit = queueLimit(category, config.cooking);
  return state.knownRecipes
    .filter((id) => config.recipes[id].category === category)
    .map((recipeId) => {
      const recipe = config.recipes[recipeId];
      return {
        recipeId,
        name: recipe.name,
        tags: config.items[recipe.dishId].tags.map((t) => config.tags[t].name),
        options: dishRarities(recipe).map((rarity) => {
          const queueSpace = limit - queue.length;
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
          // O Fogão acelera só os pratos.
          const m = category === 'dish' ? state.kitchen.timeMultiplier : 1;
          return {
            rarity,
            rarityName: config.rarities[rarity].name,
            requirements: recipe.requirements.map((req, index) => {
              const accepted =
                recipe.rarity.kind === 'fromRequirement' && recipe.rarity.index === index
                  ? [rarity]
                  : [...req.rarities];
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
  /** Está numa linha de preparo (os primeiros da fila, até o número de linhas). */
  cooking: boolean;
  /** Pronto, mas sem espaço no estoque. */
  waitingSpace: boolean;
  /** Segundos restantes (arredondados para cima). */
  secondsLeft: number;
}

export interface KitchenQueueView {
  id: KitchenQueueId;
  orders: CookOrderView[];
  limit: number;
  /** Pedidos preparados ao mesmo tempo. */
  lines: number;
  /** Segundos até a fila toda terminar. */
  totalSecondsLeft: number;
}

export function selectKitchenQueue(
  state: GameSnapshot,
  config: SimulationConfig,
  id: KitchenQueueId = 'dish',
): KitchenQueueView {
  const cooking = effectiveConfig(config, state).cooking;
  const lines = queueLines(id, cooking);
  const queue = queueOf(state.kitchen, id);
  // Cada pedido entra na linha que ficar livre primeiro; a fila acaba quando a última linha esvazia.
  const busy = Array.from({ length: lines }, () => 0);
  for (const o of queue) busy[busy.indexOf(Math.min(...busy))]! += o.remaining;
  const orders = queue.map((o, index) => ({
    index,
    recipeId: o.recipeId,
    name: config.recipes[o.recipeId].name,
    rarity: o.rarity,
    rarityName: config.rarities[o.rarity].name,
    cooking: index < lines,
    waitingSpace: index < lines && o.remaining <= 1e-9,
    secondsLeft: Math.max(0, Math.ceil(o.remaining - 1e-9)),
  }));
  return {
    id,
    orders,
    limit: queueLimit(id, config.cooking),
    lines,
    totalSecondsLeft: Math.ceil(Math.max(...busy) - 1e-9),
  };
}

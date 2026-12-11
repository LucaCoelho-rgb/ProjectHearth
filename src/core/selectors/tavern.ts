/** Seletores do salão: cardápio e clientes comendo. */
import type { RarityId } from '../../data/rarities';
import type { RecipeId } from '../../data/recipes';
import { countItem } from '../inventory';
import { dishRarities } from '../kitchen';
import type { SimulationConfig } from '../loop';
import type { GameSnapshot } from '../state';
import { dishPrice, entryChance } from '../tavern';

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

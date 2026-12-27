/** Seletores do salão: cardápio (pratos e bebidas), clientes, lotação e atendimento. */
import type { RarityId } from '../../data/rarities';
import type { RecipeId } from '../../data/recipes';
import { countItem } from '../inventory';
import { dishRarities } from '../kitchen';
import type { SimulationConfig } from '../loop';
import type { GameSnapshot } from '../state';
import { demandFor, reputationLevel } from '../reputation';
import { clampPrice, dishPrice, entryChance, recommendedPrice } from '../tavern';
import type { KitchenQueueId } from '../kitchen';
import { penalizedPrice } from '../upgrades';
import { attendants, capacity, occupancy, servingTickets, waiterCost } from '../service';

export interface MenuPriceView {
  rarity: RarityId;
  rarityName: string;
  /** Ouro cobrado do cliente. */
  price: number;
  recommended: number;
  min: number;
  max: number;
  /** Ajustes oferecidos, em ouro (ex.: [-1, 1] ou [-5, -1, 1, 5]). */
  steps: number[];
  /** Ouro recebido, com relíquias e a perda por dano na taverna. */
  received: number;
  /** Chance de um cliente entrar só por este prato (0–1). */
  entryChance: number;
}

export interface MenuSlotView {
  index: number;
  recipeId: RecipeId | null;
  name: string | null;
  /** Preço de cada raridade do prato. */
  prices: MenuPriceView[];
  /** Unidades prontas no estoque (todas as raridades). */
  inStock: number;
  /** Demanda do prato hoje (1 = cheia; cada venda do dia tira 3%). */
  demand: number;
}

export interface MenuView {
  /** Seção do cardápio: pratos ou bebidas. */
  section: KitchenQueueId;
  slots: MenuSlotView[];
  /** Receitas conhecidas que podem entrar em cada slot (as que não estão em outro slot). */
  /** Receitas conhecidas com quantos pratos prontos há; só as com estoque podem entrar num slot novo. */
  choices: { recipeId: RecipeId; name: string; inStock: number }[];
}

export function selectMenu(state: GameSnapshot, config: SimulationConfig, section: KitchenQueueId = 'dish'): MenuView {
  const menu = section === 'drink' ? state.drinkMenu : state.menu;
  const level = reputationLevel(state.reputation.points, config.reputation);
  const bonus = level * config.reputation.entryChancePerLevel;
  return {
    section,
    slots: menu.map((entry, index) => {
      if (!entry) {
        return { index, recipeId: null, name: null, prices: [], inStock: 0, demand: 1 };
      }
      const recipe = config.recipes[entry.recipeId];
      return {
        index,
        recipeId: entry.recipeId,
        name: recipe.name,
        demand: demandFor(state.reputation, recipe.dishId, config.reputation),
        prices: dishRarities(recipe).map((rarity) => {
          const recommended = recommendedPrice(recipe, rarity, level, config.reputation);
          const price = dishPrice(rarity, entry, recommended);
          const { amount, fromPrice } = config.menu.bigStep;
          return {
            rarity,
            rarityName: config.rarities[rarity].name,
            price,
            recommended,
            min: clampPrice(0, recommended, config.menu),
            max: clampPrice(Infinity, recommended, config.menu),
            steps: recommended >= fromPrice ? [-amount, -1, 1, amount] : [-1, 1],
            received: penalizedPrice(price, state.defense, config.tavern),
            entryChance: entryChance(
              price / recommended,
              config.customers,
              bonus,
              demandFor(state.reputation, recipe.dishId, config.reputation),
            ),
          };
        }),
        inStock: countItem(state.inventory, recipe.dishId),
      };
    }),
    choices: state.knownRecipes
      .filter((recipeId) => config.recipes[recipeId].category === section)
      .map((recipeId) => ({
        recipeId,
        name: config.recipes[recipeId].name,
        inStock: countItem(state.inventory, config.recipes[recipeId].dishId),
      })),
  };
}

export interface DinerView {
  /** Itens do pedido (ex.: "Bife Temperado (Comum) + Cerveja (Comum)"). */
  names: string;
  price: number;
  /** ordered = esperando atendimento; eating = comendo. */
  status: 'ordered' | 'eating';
  /** Esperando atendimento sem atendente livre (na fila). */
  queued: boolean;
  secondsLeft: number;
}

export interface TavernView {
  /** Segundos até o próximo cliente passar (arredondado para cima); null à noite. */
  nextCustomerIn: number | null;
  diners: DinerView[];
  customersPassed: number;
  customersServed: number;
  /** Foram embora porque a taverna estava lotada. */
  customersTurnedAway: number;
  goldEarned: number;
  /** Há algo do cardápio (prato ou bebida) com estoque. */
  menuHasStock: boolean;
  /** Lugares ocupados (clientes e heróis) e total. */
  occupancy: number;
  capacity: number;
}

export function selectTavern(state: GameSnapshot, config: SimulationConfig): TavernView {
  const serving = servingTickets(state.tavern, state.heroes, attendants(state.staff, config.staff));
  const stocked = (e: { recipeId: RecipeId } | null) =>
    e !== null && countItem(state.inventory, config.recipes[e.recipeId].dishId) > 0;
  return {
    nextCustomerIn: state.clock.phase === 'day' ? Math.max(0, Math.ceil(state.tavern.nextCustomerIn - 1e-9)) : null,
    diners: state.tavern.diners.map((d) => ({
      names: d.items.map((it) => `${config.items[it.itemId].name} (${config.rarities[it.rarity].name})`).join(' + '),
      price: penalizedPrice(d.price, state.defense, config.tavern),
      status: d.status,
      queued: d.status === 'ordered' && !serving.has(d.ticket),
      secondsLeft: Math.max(0, Math.ceil(d.remaining - 1e-9)),
    })),
    customersPassed: state.stats.customersPassed,
    customersServed: state.stats.customersServed,
    customersTurnedAway: state.stats.customersTurnedAway,
    goldEarned: state.stats.goldEarned,
    menuHasStock: state.menu.some(stocked) || state.drinkMenu.some(stocked),
    occupancy: occupancy(state.tavern, state.heroes),
    capacity: capacity(config.customers, state.upgrades, config.upgrades),
  };
}

export interface ServiceView {
  /** Atendentes: o taverneiro + Garçons. */
  attendants: number;
  waiters: number;
  waiterName: string;
  nextWaiterCost: number;
  canHire: boolean;
  serviceSeconds: number;
  /** Pessoas esperando atendimento (sendo atendidas ou na fila). */
  waiting: number;
}

export function selectService(state: GameSnapshot, config: SimulationConfig): ServiceView {
  const cost = waiterCost(config.staff, state.staff.waiters);
  return {
    attendants: attendants(state.staff, config.staff),
    waiters: state.staff.waiters,
    waiterName: config.staff.waiter.name,
    nextWaiterCost: cost,
    canHire: state.resources.gold >= cost,
    serviceSeconds: config.customers.serviceSeconds,
    waiting:
      state.tavern.diners.filter((d) => d.status === 'ordered').length +
      state.heroes.visitors.filter((v) => v.status === 'ordered').length,
  };
}

/**
 * Taverna: cardápio e fluxo de clientes. Funções puras.
 *
 * Durante o Dia passa 1 cliente a cada intervalo (encurtado pela reputação, ver service.ts).
 * Ele decide o pedido (prato, bebida ou os dois, pelo `order`), escolhe cada item entre os
 * do cardápio com estoque (sorteado com peso pelo `choice`) e entra com a chance do `chance`
 * para a conta total (soma cobrada ÷ soma recomendada), limitada a [minChance, maxChance].
 * Ao entrar, tira 1 unidade de cada item do estoque (a de raridade mais baixa), espera o
 * atendimento (`serviceSeconds` com um atendente livre), come por `eatingSeconds` e paga
 * tudo ao terminar.
 */
import type { ItemId } from '../data/items';
import type { RarityDef, RarityId } from '../data/rarities';
import type { RecipeDef, RecipeId } from '../data/recipes';
import { countItem, removeItem, type Inventory } from './inventory';
import { pickWeighted, type Rng } from './rng';

export interface MenuConfig {
  /** Slots de pratos do cardápio (2 no início; upgrade Cardápio soma). */
  slots: number;
  /** Slots de bebidas do cardápio. */
  drinkSlots: number;
  /** Faixa do preço em ouro, em relação ao recomendado (0.5 = metade). */
  priceFactor: { min: number; max: number };
  /** Passo extra de `amount` ouro para pratos com preço recomendado de pelo menos `fromPrice`. */
  bigStep: { amount: number; fromPrice: number };
}

export interface CustomerConfig {
  /** Intervalo entre clientes = baseSeconds ÷ (1 + perSale × vendas), no mínimo minSeconds. */
  arrival: { baseSeconds: number; perSale: number; minSeconds: number };
  eatingSeconds: number;
  /** Tempo de um atendente para atender uma pessoa. */
  serviceSeconds: number;
  /** Lugares da taverna (clientes e heróis esperando ou comendo). */
  capacity: number;
  /** Chance de cada pedido quando há prato e bebida disponíveis. */
  order: { dishOnly: number; drinkOnly: number; both: number };
  /** Peso do prato na escolha = (preço recomendado)^exponent; pratos mais valiosos atraem mais. */
  choice: { exponent: number };
  /** Chance de entrar = base × e^(−k·(f−1)), com f = preço escolhido / recomendado. */
  chance: { base: number; k: number };
  minChance: number;
  maxChance: number;
}

/** Prato no cardápio com os preços escolhidos pelo jogador. */
export interface MenuEntry {
  recipeId: RecipeId;
  /** Preço em ouro por raridade; sem valor = preço recomendado. */
  prices: Partial<Record<RarityId, number>>;
}

export type Menu = (MenuEntry | null)[];

/** Item pedido por um cliente (prato ou bebida). */
export interface OrderItem {
  itemId: ItemId;
  rarity: RarityId;
  price: number;
}

/** Cliente na taverna: esperando atendimento (`ordered`) ou comendo (`eating`). */
export interface Diner {
  items: OrderItem[];
  /** Ouro pago ao terminar (soma dos itens). */
  price: number;
  status: 'ordered' | 'eating';
  /** Senha na fila de atendimento (compartilhada com os heróis). */
  ticket: number;
  /** Segundos de atendimento (ordered, só corre com atendente livre) ou de refeição restantes. */
  remaining: number;
}

export interface TavernState {
  /** Segundos até o próximo cliente passar. */
  nextCustomerIn: number;
  diners: Diner[];
  /** Próxima senha da fila de atendimento. */
  nextTicket: number;
}

export interface TavernTables {
  recipes: Record<RecipeId, RecipeDef>;
  rarities: Record<RarityId, RarityDef>;
  customers: CustomerConfig;
}

export function createTavern(config: CustomerConfig): TavernState {
  return { nextCustomerIn: config.arrival.baseSeconds, diners: [], nextTicket: 1 };
}

export function createMenu(config: MenuConfig): Menu {
  return Array.from({ length: config.slots }, () => null);
}

export function createDrinkMenu(config: MenuConfig): Menu {
  return Array.from({ length: config.drinkSlots }, () => null);
}

/** Chance de um cliente entrar dado o fator de preço (preço escolhido / recomendado). */
export function entryChance(priceFactor: number, config: CustomerConfig): number {
  const { base, k } = config.chance;
  const raw = base * Math.exp(-k * (priceFactor - 1));
  return Math.min(config.maxChance, Math.max(config.minChance, raw));
}

/** Peso de um prato do cardápio na escolha do cliente. */
export function choiceWeight(recipe: RecipeDef, rarity: RarityId, config: CustomerConfig): number {
  const price = recipe.recommendedPrice[rarity] ?? 1;
  return Math.pow(Math.max(1, price), config.choice.exponent);
}

/** Preço cobrado por um prato do cardápio numa raridade: o escolhido ou, sem escolha, o recomendado. */
export function dishPrice(recipe: RecipeDef, rarity: RarityId, entry: Pick<MenuEntry, 'prices'>): number {
  return entry.prices[rarity] ?? recipe.recommendedPrice[rarity] ?? 1;
}

/** Limita o preço à faixa permitida, em ouro inteiro (ex.: Cerveja de 4g vai de 2g a 8g). */
export function clampPrice(price: number, recommended: number, config: MenuConfig): number {
  const { min, max } = config.priceFactor;
  const lowest = Math.max(1, Math.round(recommended * min));
  return Math.min(Math.round(recommended * max), Math.max(lowest, Math.round(price)));
}

/** Raridade mais baixa do prato com estoque, ou `null`. */
export function lowestStockRarity(
  inventory: readonly Inventory[number][],
  recipe: RecipeDef,
  rarities: Record<RarityId, RarityDef>,
): RarityId | null {
  const options = (Object.keys(recipe.recommendedPrice) as RarityId[])
    .filter((r) => countItem(inventory, recipe.dishId, r) > 0)
    .sort((a, b) => rarities[a].tier - rarities[b].tier);
  return options[0] ?? null;
}

export type ArrivalOutcome = 'entered' | 'declined' | 'no-stock';

/** Cliente que entrou, antes de receber senha. */
export type NewDiner = Omit<Diner, 'ticket'>;

export interface ArrivalResult {
  outcome: ArrivalOutcome;
  inventory: Inventory;
  diner: NewDiner | null;
}

/** Entradas do cardápio com estoque. */
function stocked(inventory: Inventory, menu: readonly (MenuEntry | null)[], tables: TavernTables): MenuEntry[] {
  return menu.filter(
    (e): e is MenuEntry =>
      e !== null && lowestStockRarity(inventory, tables.recipes[e.recipeId], tables.rarities) !== null,
  );
}

function pickEntry(inventory: Inventory, entries: MenuEntry[], tables: TavernTables, rng: Rng): MenuEntry {
  return pickWeighted(
    rng,
    entries.map((e) => {
      const recipe = tables.recipes[e.recipeId];
      const rarity = lowestStockRarity(inventory, recipe, tables.rarities)!;
      return { value: e, weight: choiceWeight(recipe, rarity, tables.customers) };
    }),
  );
}

/** O que o cliente pede: com prato e bebida disponíveis, sorteia pelo `order`; senão, o que houver. */
function pickOrderKind(hasDish: boolean, hasDrink: boolean, config: CustomerConfig, rng: Rng) {
  if (!hasDrink) return { dish: true, drink: false };
  if (!hasDish) return { dish: false, drink: true };
  const { dishOnly, drinkOnly, both } = config.order;
  const r = rng() * (dishOnly + drinkOnly + both);
  if (r < dishOnly) return { dish: true, drink: false };
  if (r < dishOnly + drinkOnly) return { dish: false, drink: true };
  return { dish: true, drink: true };
}

/**
 * Resolve a passagem de um cliente pela porta. Só usa o RNG se houver algo com estoque.
 * A lotação é conferida antes (em `customerArrives`).
 */
export function resolveArrival(
  inventory: Inventory,
  menu: readonly (MenuEntry | null)[],
  drinkMenu: readonly (MenuEntry | null)[],
  tables: TavernTables,
  rng: Rng,
): ArrivalResult {
  const dishes = stocked(inventory, menu, tables);
  const drinks = stocked(inventory, drinkMenu, tables);
  if (dishes.length === 0 && drinks.length === 0) return { outcome: 'no-stock', inventory, diner: null };

  const kind = pickOrderKind(dishes.length > 0, drinks.length > 0, tables.customers, rng);
  const entries = [
    ...(kind.dish ? [pickEntry(inventory, dishes, tables, rng)] : []),
    ...(kind.drink ? [pickEntry(inventory, drinks, tables, rng)] : []),
  ];
  let recommended = 0;
  const items: OrderItem[] = entries.map((e) => {
    const recipe = tables.recipes[e.recipeId];
    const rarity = lowestStockRarity(inventory, recipe, tables.rarities)!;
    recommended += recipe.recommendedPrice[rarity]!;
    return { itemId: recipe.dishId, rarity, price: dishPrice(recipe, rarity, e) };
  });
  const price = items.reduce((n, it) => n + it.price, 0);
  if (rng() >= entryChance(price / recommended, tables.customers)) {
    return { outcome: 'declined', inventory, diner: null };
  }

  let next = inventory;
  for (const it of items) next = removeItem(next, it.itemId, it.rarity, 1)!;
  return {
    outcome: 'entered',
    inventory: next,
    diner: {
      items,
      price,
      status: 'ordered',
      remaining: tables.customers.serviceSeconds,
    },
  };
}

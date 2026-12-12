/**
 * Taverna: cardápio e fluxo de clientes. Funções puras.
 *
 * Durante o Dia passa 1 cliente a cada intervalo (encurtado pela reputação, ver service.ts).
 * Ele decide o pedido (prato, bebida ou os dois, pelo `order`), escolhe cada item entre os
 * do cardápio com estoque (sorteado com peso pelo `choice`) e entra com a chance do `chance`
 * para o fator de preço (média dos itens), limitada a [minChance, maxChance].
 * `choice` e `chance` são regras com `kind`: estilos de clientes diferentes no futuro
 * entram como novos `kind` (ou como uma lista de estilos, cada um com suas regras).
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
  /** Fator de preço sobre o recomendado: 1 = preço recomendado. */
  priceFactor: { min: number; max: number; step: number; default: number };
}

/**
 * Como o cliente escolhe o prato entre os que têm estoque.
 * - uniform: todos com o mesmo peso.
 * - byPrice: peso = (preço recomendado do prato)^exponent; pratos mais valiosos atraem mais.
 */
export type CustomerChoiceRule = { kind: 'uniform' } | { kind: 'byPrice'; exponent: number };

/**
 * Chance de entrar dado o fator de preço `f` (escolhido / recomendado).
 * - power: `base × (1/f)^exponent` (fórmula da v0.2.1; o ótimo de ouro fica abaixo de 100%).
 * - exponential: `base × e^(−k·(f−1))`; com k = 1 o ouro por cliente é máximo em f = 1.
 */
export type CustomerChanceRule =
  { kind: 'power'; base: number; exponent: number } | { kind: 'exponential'; base: number; k: number };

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
  choice: CustomerChoiceRule;
  chance: CustomerChanceRule;
  minChance: number;
  maxChance: number;
}

/** Prato no cardápio com o fator de preço escolhido pelo jogador. */
export interface MenuEntry {
  recipeId: RecipeId;
  priceFactor: number;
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
  const rule = config.chance;
  let raw: number;
  if (rule.kind === 'power') {
    const ratio = priceFactor > 0 ? 1 / priceFactor : Infinity;
    raw = rule.base * Math.pow(ratio, rule.exponent);
  } else {
    raw = rule.base * Math.exp(-rule.k * (priceFactor - 1));
  }
  return Math.min(config.maxChance, Math.max(config.minChance, raw));
}

/** Peso de um prato do cardápio na escolha do cliente. */
export function choiceWeight(recipe: RecipeDef, rarity: RarityId, config: CustomerConfig): number {
  const rule = config.choice;
  if (rule.kind === 'uniform') return 1;
  const price = recipe.recommendedPrice[rarity] ?? 1;
  return Math.pow(Math.max(1, price), rule.exponent);
}

/** Preço cobrado por um prato numa raridade com um fator de preço (mínimo 1). */
export function dishPrice(recipe: RecipeDef, rarity: RarityId, priceFactor: number): number {
  const recommended = recipe.recommendedPrice[rarity] ?? 0;
  return Math.max(1, Math.round(recommended * priceFactor));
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
  const chance = entries.reduce((n, e) => n + entryChance(e.priceFactor, tables.customers), 0) / entries.length;
  if (rng() >= chance) return { outcome: 'declined', inventory, diner: null };

  let next = inventory;
  const items: OrderItem[] = entries.map((e) => {
    const recipe = tables.recipes[e.recipeId];
    const rarity = lowestStockRarity(next, recipe, tables.rarities)!;
    next = removeItem(next, recipe.dishId, rarity, 1)!;
    return { itemId: recipe.dishId, rarity, price: dishPrice(recipe, rarity, e.priceFactor) };
  });
  return {
    outcome: 'entered',
    inventory: next,
    diner: {
      items,
      price: items.reduce((n, it) => n + it.price, 0),
      status: 'ordered',
      remaining: tables.customers.serviceSeconds,
    },
  };
}

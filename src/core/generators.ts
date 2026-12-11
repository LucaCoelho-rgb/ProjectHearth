/**
 * Geradores de coleta (Caçador e Coletor): custo, sorteio de tempo/raridade/item
 * e avanço dos temporizadores. Cada unidade comprada trabalha em paralelo.
 */
import type { AreaDef, AreaId } from '../data/areas';
import type { ItemDef, ItemId } from '../data/items';
import { RARITY_IDS, type RarityDef, type RarityId } from '../data/rarities';
import { addItem, type Inventory, type InventoryConfig } from './inventory';
import type { RecipeDef, RecipeId } from '../data/recipes';
import { pickUniform, pickWeighted, rollBetween, type Rng } from './rng';
import { scarcityWeights, type ScarcityConfig } from './scarcity';
import type { GeneratorId, GeneratorMap, PhaseId, ResourceId } from './state';

/** Configuração declarativa de um gerador (valores vêm de `src/data`). */
export interface GeneratorConfig {
  id: GeneratorId;
  /** Nome exibido na UI. */
  name: string;
  /** Recurso usado para comprar. */
  costResource: ResourceId;
  /** Custo da primeira unidade. */
  baseCost: number;
  /** Custo = floor(baseCost × costMultiplier^owned). */
  costMultiplier: number;
  /** Fases em que o gerador trabalha. */
  activePhases: readonly PhaseId[];
  /** Duração sorteada de cada ação de coleta, em segundos. */
  actionSeconds: { min: number; max: number };
  /** Resultado garantido da primeira ação concluída (onboarding). */
  firstAction: { itemId: ItemId; rarity: RarityId };
}

export type GeneratorConfigMap = Record<GeneratorId, GeneratorConfig>;

/** Catálogos necessários para sortear um item. */
export interface DropTables {
  items: Record<ItemId, ItemDef>;
  rarities: Record<RarityId, RarityDef>;
  recipes: Record<RecipeId, RecipeDef>;
  scarcity: ScarcityConfig;
}

/** Regras da coleta (ver COLLECTION em balance.ts). */
export interface CollectionRules {
  /** Só traz ingrediente (e raridade) que alguma receita conhecida usa. */
  onlyKnownRecipeIngredients: boolean;
}

/** Raridades permitidas por item na coleta (itens fora do mapa não vêm). */
export type DropFilter = ReadonlyMap<ItemId, readonly RarityId[]>;

/**
 * Itens de `outputs` (e raridades) que as receitas conhecidas usam. `null` se nenhum
 * servir: aí a coleta volta ao sorteio sem filtro, para a unidade nunca ficar parada.
 */
export function knownRecipeDropFilter(
  outputs: readonly ItemId[],
  knownRecipes: readonly RecipeId[],
  tables: Pick<DropTables, 'items' | 'recipes'>,
): DropFilter | null {
  const allowed = new Map<ItemId, RarityId[]>();
  for (const id of outputs) {
    const rarities = tables.items[id].rarities.filter((r) =>
      knownRecipes.some((rid) =>
        tables.recipes[rid].requirements.some((req) => req.itemId === id && req.rarities.includes(r)),
      ),
    );
    if (rarities.length > 0) allowed.set(id, rarities);
  }
  return allowed.size > 0 ? allowed : null;
}

/**
 * Filtro da coleta para uma área: só o que as receitas conhecidas usam, quando a regra
 * `onlyKnownRecipeIngredients` está ligada; `null` = sem filtro (traz tudo da área).
 */
export function collectionFilter(
  outputs: readonly ItemId[],
  knownRecipes: readonly RecipeId[] | undefined,
  config: Pick<CollectionConfig, 'items' | 'recipes' | 'collection'>,
): DropFilter | null {
  return config.collection?.onlyKnownRecipeIngredients && knownRecipes
    ? knownRecipeDropFilter(outputs, knownRecipes, config)
    : null;
}

/** Itens que uma unidade pode trazer agora de `outputs` (mesma regra da coleta). */
export function collectableOutputs(
  outputs: readonly ItemId[],
  knownRecipes: readonly RecipeId[] | undefined,
  config: Pick<CollectionConfig, 'items' | 'recipes' | 'collection'>,
): ItemId[] {
  const filter = collectionFilter(outputs, knownRecipes, config);
  return filter ? outputs.filter((id) => filter.has(id)) : [...outputs];
}

export interface Drop {
  itemId: ItemId;
  rarity: RarityId;
}

/** Custo da próxima unidade, dada a quantidade já possuída. Arredondado para baixo. */
export function getGeneratorCost(config: GeneratorConfig, owned: number): number {
  return Math.floor(config.baseCost * Math.pow(config.costMultiplier, owned));
}

/** Sorteia a duração de uma ação de coleta. */
export function rollActionSeconds(rng: Rng, config: GeneratorConfig): number {
  return rollBetween(rng, config.actionSeconds.min, config.actionSeconds.max);
}

/** Sorteia uma raridade pelos pesos (60/25/10/5). */
export function rollRarity(rng: Rng, rarities: Record<RarityId, RarityDef>): RarityId {
  return pickWeighted(
    rng,
    RARITY_IDS.map((id) => ({ value: id, weight: rarities[id].dropWeight })),
  );
}

/**
 * Sorteia o item de uma ação: primeiro a raridade, depois um item da lista (o que a função
 * traz na área da unidade) que exista nessa raridade, com peso pela hierarquia de escassez (ver scarcity.ts).
 * Se nenhum existir, usa a raridade válida mais próxima de um item sorteado.
 */
export function rollDrop(
  rng: Rng,
  allOutputs: readonly ItemId[],
  tables: DropTables,
  filter?: DropFilter | null,
): Drop {
  const outputs = filter ? allOutputs.filter((id) => filter.has(id)) : allOutputs;
  const raritiesOf = (id: ItemId) => filter?.get(id) ?? tables.items[id].rarities;
  const rarity = rollRarity(rng, tables.rarities);
  const candidates = outputs.filter((id) => raritiesOf(id).includes(rarity));
  if (candidates.length === 1) return { itemId: candidates[0]!, rarity };
  if (candidates.length > 1) {
    const weights = scarcityWeights(candidates, rarity, tables.recipes, tables.scarcity);
    return {
      itemId: pickWeighted(
        rng,
        candidates.map((value, i) => ({ value, weight: weights[i]! })),
      ),
      rarity,
    };
  }

  const itemId = pickUniform(rng, outputs);
  const tier = tables.rarities[rarity].tier;
  const closest = [...raritiesOf(itemId)].sort(
    (a, b) => Math.abs(tables.rarities[a].tier - tier) - Math.abs(tables.rarities[b].tier - tier),
  )[0];
  if (!closest) throw new Error(`Item sem raridade válida: ${itemId}`);
  return { itemId, rarity: closest };
}

/** Parte do estado tocada pela coleta. */
export interface CollectionState {
  generators: GeneratorMap;
  /** Receitas conhecidas (para `CollectionRules.onlyKnownRecipeIngredients`). */
  knownRecipes?: readonly RecipeId[] | undefined;
  inventory: Inventory;
  itemsCollected: number;
  itemsLost: number;
}

export interface CollectionConfig extends DropTables {
  generators: GeneratorConfigMap;
  areas: Record<AreaId, AreaDef>;
  inventory: InventoryConfig;
  collection?: CollectionRules | undefined;
}

/** Próxima entrega de coleta: gerador, unidade e segundos até ela. */
export interface CollectionEvent {
  id: GeneratorId;
  index: number;
  t: number;
}

/** Próxima entrega entre todas as unidades ativas na fase (empate: ordem dos geradores e das unidades). */
export function nextCollection(
  generators: GeneratorMap,
  phase: PhaseId,
  configs: GeneratorConfigMap,
): CollectionEvent | null {
  let next: CollectionEvent | null = null;
  for (const id of Object.keys(generators) as GeneratorId[]) {
    if (!configs[id].activePhases.includes(phase)) continue;
    generators[id].timers.forEach((t, index) => {
      if (next === null || t < next.t - 1e-9) next = { id, index, t };
    });
  }
  return next;
}

/** Desconta `seconds` dos temporizadores das unidades ativas na fase. */
export function elapseCollection(
  generators: GeneratorMap,
  phase: PhaseId,
  seconds: number,
  configs: GeneratorConfigMap,
): GeneratorMap {
  if (!(seconds > 0)) return generators;
  const next = { ...generators };
  for (const id of Object.keys(generators) as GeneratorId[]) {
    const gen = generators[id];
    if (gen.timers.length === 0 || !configs[id].activePhases.includes(phase)) continue;
    next[id] = { ...gen, timers: gen.timers.map((t) => Math.max(0, t - seconds)) };
  }
  return next;
}

/** Conclui a ação da unidade `index` do gerador `id`: entrega 1 item e sorteia a próxima duração. */
export function completeCollection(
  current: CollectionState,
  id: GeneratorId,
  index: number,
  config: CollectionConfig,
  rng: Rng,
): CollectionState {
  const gen = current.generators[id];
  const cfg = config.generators[id];
  const outputs = config.areas[gen.areas[index]!].outputs[id];
  const filter = collectionFilter(outputs, current.knownRecipes, config);
  const drop = gen.firstActionDone ? rollDrop(rng, outputs, config, filter) : cfg.firstAction;
  const added = addItem(current.inventory, drop.itemId, drop.rarity, 1, config.inventory);
  const timers = gen.timers.slice();
  timers[index] = Math.max(0.1, rollActionSeconds(rng, cfg));
  return {
    ...current,
    generators: { ...current.generators, [id]: { ...gen, timers, firstActionDone: true } },
    inventory: added.inventory,
    itemsCollected: current.itemsCollected + added.added,
    itemsLost: current.itemsLost + added.lost,
  };
}

/**
 * Avança a coleta por `dtSeconds` dentro de uma única fase, com as entregas em ordem
 * cronológica entre todas as unidades (o resultado não depende do tamanho do passo).
 * O `step` do loop faz o mesmo intercalando também os eventos da taverna.
 */
export function applyCollection(
  current: CollectionState,
  phase: PhaseId,
  dtSeconds: number,
  config: CollectionConfig,
  rng: Rng,
): CollectionState {
  if (!(dtSeconds > 0)) return current;
  let state = current;
  let left = dtSeconds;
  for (;;) {
    const next = nextCollection(state.generators, phase, config.generators);
    if (next === null || next.t > left + 1e-9) break;
    const elapsed = Math.max(0, next.t);
    state = { ...state, generators: elapseCollection(state.generators, phase, elapsed, config.generators) };
    left -= elapsed;
    state = completeCollection(state, next.id, next.index, config, rng);
  }
  if (state === current) {
    const generators = elapseCollection(current.generators, phase, left, config.generators);
    return generators === current.generators ? current : { ...current, generators };
  }
  return { ...state, generators: elapseCollection(state.generators, phase, left, config.generators) };
}

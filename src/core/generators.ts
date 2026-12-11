/**
 * Geradores de coleta (Caçador e Coletor): custo, sorteio de tempo/raridade/item
 * e avanço dos temporizadores. Cada unidade comprada trabalha em paralelo.
 */
import type { ItemDef, ItemId } from '../data/items';
import { RARITY_IDS, type RarityDef, type RarityId } from '../data/rarities';
import { addItem, type Inventory, type InventoryConfig } from './inventory';
import { pickUniform, pickWeighted, rollBetween, type Rng } from './rng';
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
  /** Itens que este gerador pode trazer. */
  outputs: readonly ItemId[];
  /** Resultado garantido da primeira ação concluída (onboarding). */
  firstAction: { itemId: ItemId; rarity: RarityId };
}

export type GeneratorConfigMap = Record<GeneratorId, GeneratorConfig>;

/** Catálogos necessários para sortear um item. */
export interface DropTables {
  items: Record<ItemId, ItemDef>;
  rarities: Record<RarityId, RarityDef>;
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

/** Sorteia uma raridade pelos pesos (50/25/15/10). */
export function rollRarity(rng: Rng, rarities: Record<RarityId, RarityDef>): RarityId {
  return pickWeighted(
    rng,
    RARITY_IDS.map((id) => ({ value: id, weight: rarities[id].dropWeight })),
  );
}

/**
 * Sorteia o item de uma ação: primeiro a raridade, depois um item do gerador
 * que exista nessa raridade. Se nenhum existir, usa a raridade válida mais próxima
 * de um item sorteado.
 */
export function rollDrop(rng: Rng, config: GeneratorConfig, tables: DropTables): Drop {
  const rarity = rollRarity(rng, tables.rarities);
  const candidates = config.outputs.filter((id) => tables.items[id].rarities.includes(rarity));
  if (candidates.length > 0) return { itemId: pickUniform(rng, candidates), rarity };

  const itemId = pickUniform(rng, config.outputs);
  const tier = tables.rarities[rarity].tier;
  const closest = [...tables.items[itemId].rarities].sort(
    (a, b) => Math.abs(tables.rarities[a].tier - tier) - Math.abs(tables.rarities[b].tier - tier),
  )[0];
  if (!closest) throw new Error(`Item sem raridade válida: ${itemId}`);
  return { itemId, rarity: closest };
}

/** Parte do estado tocada pela coleta. */
export interface CollectionState {
  generators: GeneratorMap;
  inventory: Inventory;
  itemsCollected: number;
  itemsLost: number;
}

export interface CollectionConfig extends DropTables {
  generators: GeneratorConfigMap;
  inventory: InventoryConfig;
}

/**
 * Avança os temporizadores de todas as unidades por `dtSeconds` dentro de uma única fase.
 * As entregas são processadas em ordem cronológica (entre todas as unidades), então
 * o resultado não depende do tamanho do passo. Cada ação concluída entrega 1 item no
 * estoque (ou se perde se estiver cheio) e sorteia a duração da próxima.
 */
export function applyCollection(
  current: CollectionState,
  phase: PhaseId,
  dtSeconds: number,
  config: CollectionConfig,
  rng: Rng,
): CollectionState {
  if (!(dtSeconds > 0)) return current;

  const ids = (Object.keys(current.generators) as GeneratorId[]).filter(
    (id) => current.generators[id].timers.length > 0 && config.generators[id].activePhases.includes(phase),
  );
  if (ids.length === 0) return current;

  let { inventory, itemsCollected, itemsLost } = current;
  const timers = Object.fromEntries(ids.map((id) => [id, [...current.generators[id].timers]])) as Record<
    GeneratorId,
    number[]
  >;
  const firstDone = Object.fromEntries(
    ids.map((id) => [id, current.generators[id].firstActionDone]),
  ) as Record<GeneratorId, boolean>;

  let left = dtSeconds;
  for (;;) {
    // Próxima entrega entre todas as unidades (empate: ordem dos geradores e das unidades).
    let next: { id: GeneratorId; index: number; t: number } | null = null;
    for (const id of ids) {
      timers[id].forEach((t, index) => {
        if (next === null || t < next.t - 1e-9) next = { id, index, t };
      });
    }
    const found = next as { id: GeneratorId; index: number; t: number } | null;
    if (found === null || found.t > left + 1e-9) break;

    const elapsed = Math.max(0, found.t);
    for (const id of ids) timers[id] = timers[id].map((t) => t - elapsed);
    left -= elapsed;

    const cfg = config.generators[found.id];
    const drop = firstDone[found.id] ? rollDrop(rng, cfg, config) : cfg.firstAction;
    firstDone[found.id] = true;
    const added = addItem(inventory, drop.itemId, drop.rarity, 1, config.inventory);
    inventory = added.inventory;
    itemsCollected += added.added;
    itemsLost += added.lost;
    timers[found.id][found.index] = Math.max(0.1, rollActionSeconds(rng, cfg));
  }

  const generators = { ...current.generators };
  for (const id of ids) {
    generators[id] = {
      ...generators[id],
      timers: timers[id].map((t) => Math.max(0, t - left)),
      firstActionDone: firstDone[id],
    };
  }
  return { generators, inventory, itemsCollected, itemsLost };
}

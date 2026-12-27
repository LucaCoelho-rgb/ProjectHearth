/**
 * Estoque unificado da taverna: N slots fixos, pilhas de até `maxStack` unidades
 * do mesmo item com a mesma raridade. Funções puras.
 */
import type { GearExtras, GearProperty } from './equipment';
import type { ItemId } from '../data/items';
import type { RarityId } from '../data/rarities';

export interface InventoryConfig {
  /** Quantidade de slots (20 no início da Fase 2). */
  slotCount: number;
  /** Máximo de unidades iguais (mesmo item + mesma raridade) por slot. */
  maxStack: number;
}

/** Uma pilha num slot. */
export interface ItemStack {
  itemId: ItemId;
  rarity: RarityId;
  quantity: number;
  /** Só equipamentos: nível do item (noite em que caiu). Equipamento não empilha (quantidade 1). */
  level?: number | undefined;
  /** Só equipamentos: propriedades sorteadas (B4); sem a chave = nenhuma. */
  props?: GearProperty[] | undefined;
  /** Encantamento do equipamento (itens épicos). */
  enchant?: string | undefined;
}

/** Slot vazio = `null`. O array tem sempre `slotCount` posições. */
export type InventorySlot = ItemStack | null;
export type Inventory = InventorySlot[];

export function createInventory(config: InventoryConfig): Inventory {
  return Array.from({ length: config.slotCount }, () => null);
}

export interface AddResult {
  inventory: Inventory;
  /** Unidades guardadas. */
  added: number;
  /** Unidades perdidas por falta de espaço. */
  lost: number;
}

/**
 * Guarda `quantity` unidades: completa primeiro as pilhas iguais já existentes,
 * depois abre pilhas em slots vazios. O que não couber se perde.
 */
export function addItem(
  inventory: Inventory,
  itemId: ItemId,
  rarity: RarityId,
  quantity: number,
  config: InventoryConfig,
): AddResult {
  const next = inventory.slice();
  let left = Math.max(0, Math.floor(quantity));

  for (let i = 0; i < next.length && left > 0; i++) {
    const slot = next[i];
    if (
      slot &&
      slot.itemId === itemId &&
      slot.rarity === rarity &&
      slot.level === undefined &&
      slot.quantity < config.maxStack
    ) {
      const put = Math.min(left, config.maxStack - slot.quantity);
      next[i] = { ...slot, quantity: slot.quantity + put };
      left -= put;
    }
  }
  for (let i = 0; i < next.length && left > 0; i++) {
    if (next[i] === null) {
      const put = Math.min(left, config.maxStack);
      next[i] = { itemId, rarity, quantity: put };
      left -= put;
    }
  }

  const added = Math.max(0, Math.floor(quantity)) - left;
  return { inventory: added > 0 ? next : inventory, added, lost: left };
}

/**
 * Guarda um equipamento (não empilha): ocupa sozinho o primeiro slot vazio. Sem slot vazio,
 * ele se perde (`lost` = 1), como qualquer item com o estoque cheio.
 */
export function addGear(
  inventory: Inventory,
  itemId: ItemId,
  rarity: RarityId,
  level: number,
  extras: GearExtras = {},
): AddResult {
  const index = inventory.indexOf(null);
  if (index < 0) return { inventory, added: 0, lost: 1 };
  const next = inventory.slice();
  next[index] = {
    itemId,
    rarity,
    quantity: 1,
    level: Math.max(1, Math.floor(level)),
    ...(extras.props?.length ? { props: extras.props } : {}),
    ...(extras.enchant ? { enchant: extras.enchant } : {}),
  };
  return { inventory: next, added: 1, lost: 0 };
}

/**
 * Descarta `quantity` unidades do slot (padrão: a pilha inteira).
 * Devolve `null` se o slot não existe ou está vazio.
 */
export function discardFromSlot(inventory: Inventory, slotIndex: number, quantity?: number): Inventory | null {
  const slot = inventory[slotIndex];
  if (!Number.isInteger(slotIndex) || !slot) return null;
  const amount = quantity === undefined ? slot.quantity : Math.floor(quantity);
  if (!(amount > 0)) return null;
  const next = inventory.slice();
  const remaining = slot.quantity - amount;
  next[slotIndex] = remaining > 0 ? { ...slot, quantity: remaining } : null;
  return next;
}

/** Slots ocupados. */
export function countUsedSlots(inventory: readonly InventorySlot[]): number {
  return inventory.reduce((n, slot) => (slot ? n + 1 : n), 0);
}

/** Total de unidades de um item (opcionalmente de uma raridade). */
export function countItem(inventory: readonly InventorySlot[], itemId: ItemId, rarity?: RarityId): number {
  return inventory.reduce(
    (n, slot) =>
      slot && slot.itemId === itemId && (rarity === undefined || slot.rarity === rarity) ? n + slot.quantity : n,
    0,
  );
}

/**
 * Remove `quantity` unidades de um item numa raridade, das últimas pilhas para as primeiras.
 * Devolve `null` (sem mudar nada) se não houver unidades suficientes.
 */
export function removeItem(inventory: Inventory, itemId: ItemId, rarity: RarityId, quantity: number): Inventory | null {
  let left = Math.floor(quantity);
  if (!(left > 0) || countItem(inventory, itemId, rarity) < left) return null;
  const next = inventory.slice();
  for (let i = next.length - 1; i >= 0 && left > 0; i--) {
    const slot = next[i];
    if (!slot || slot.itemId !== itemId || slot.rarity !== rarity) continue;
    const take = Math.min(left, slot.quantity);
    next[i] = slot.quantity - take > 0 ? { ...slot, quantity: slot.quantity - take } : null;
    left -= take;
  }
  return next;
}

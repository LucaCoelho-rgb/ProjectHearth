import { describe, expect, it } from 'vitest';
import { INVENTORY } from '../data/balance';
import { addItem, countItem, countUsedSlots, createInventory, discardFromSlot } from './inventory';

const small = { slotCount: 2, maxStack: 10 };

describe('estoque', () => {
  it('começa com 20 slots vazios', () => {
    const inv = createInventory(INVENTORY);
    expect(inv).toHaveLength(20);
    expect(countUsedSlots(inv)).toBe(0);
  });

  it('empilha até 10 iguais e abre nova pilha ao passar', () => {
    let inv = createInventory(INVENTORY);
    inv = addItem(inv, 'carne', 'comum', 7, INVENTORY).inventory;
    inv = addItem(inv, 'carne', 'comum', 5, INVENTORY).inventory;
    expect(inv[0]).toEqual({ itemId: 'carne', rarity: 'comum', quantity: 10 });
    expect(inv[1]).toEqual({ itemId: 'carne', rarity: 'comum', quantity: 2 });
    expect(countItem(inv, 'carne')).toBe(12);
  });

  it('mesma comida com raridade diferente ocupa outro slot', () => {
    let inv = createInventory(INVENTORY);
    inv = addItem(inv, 'carne', 'comum', 1, INVENTORY).inventory;
    inv = addItem(inv, 'carne', 'raro', 1, INVENTORY).inventory;
    expect(countUsedSlots(inv)).toBe(2);
    expect(countItem(inv, 'carne', 'raro')).toBe(1);
  });

  it('completa pilha incompleta antes de usar slot vazio anterior', () => {
    let inv = createInventory(INVENTORY);
    inv = addItem(inv, 'ervas', 'comum', 1, INVENTORY).inventory;
    inv = addItem(inv, 'carne', 'comum', 1, INVENTORY).inventory;
    inv = discardFromSlot(inv, 0)!;
    inv = addItem(inv, 'carne', 'comum', 1, INVENTORY).inventory;
    expect(inv[0]).toBeNull();
    expect(inv[1]).toEqual({ itemId: 'carne', rarity: 'comum', quantity: 2 });
  });

  it('estoque cheio: o que não cabe se perde', () => {
    let inv = createInventory(small);
    inv = addItem(inv, 'carne', 'comum', 10, small).inventory;
    inv = addItem(inv, 'ervas', 'comum', 8, small).inventory;
    const r = addItem(inv, 'ervas', 'comum', 5, small);
    expect(r.added).toBe(2);
    expect(r.lost).toBe(3);
    const none = addItem(r.inventory, 'frutas', 'comum', 1, small);
    expect(none).toEqual({ inventory: r.inventory, added: 0, lost: 1 });
  });

  it('descarta parte ou a pilha toda; slot vazio recusa', () => {
    let inv = addItem(createInventory(INVENTORY), 'frutas', 'incomum', 4, INVENTORY).inventory;
    inv = discardFromSlot(inv, 0, 1)!;
    expect(inv[0]?.quantity).toBe(3);
    inv = discardFromSlot(inv, 0, 99)!;
    expect(inv[0]).toBeNull();
    expect(discardFromSlot(inv, 0)).toBeNull();
    expect(discardFromSlot(inv, 50)).toBeNull();
  });

  it('não muta a entrada', () => {
    const inv = createInventory(INVENTORY);
    addItem(inv, 'carne', 'comum', 3, INVENTORY);
    expect(countUsedSlots(inv)).toBe(0);
  });
});

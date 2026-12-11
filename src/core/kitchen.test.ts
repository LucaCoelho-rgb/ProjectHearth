import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/balance';
import { RECIPES } from '../data/recipes';
import { addItem, countItem, createInventory, type Inventory } from './inventory';
import { cook, dishRarities, planCook } from './kitchen';

const inv = (...items: [Parameters<typeof addItem>[1], Parameters<typeof addItem>[2], number][]): Inventory => {
  let i = createInventory(SIMULATION.inventory);
  for (const [id, r, q] of items) i = addItem(i, id, r, q, SIMULATION.inventory).inventory;
  return i;
};

describe('cozinha', () => {
  it('raridades possíveis de cada prato', () => {
    expect(dishRarities(RECIPES.bife_temperado)).toEqual(['comum']);
    expect(dishRarities(RECIPES.carne_cozida_fina)).toEqual(['incomum']);
    expect(dishRarities(RECIPES.file_especiarias)).toEqual(['raro', 'epico']);
    expect(dishRarities(RECIPES.salada_frutas)).toEqual(['comum', 'incomum']);
  });

  it('Bife Temperado: 1 Carne Comum + 1 Ervas → 1 Bife Comum', () => {
    const r = cook(inv(['carne', 'comum', 2], ['ervas', 'comum', 1]), RECIPES.bife_temperado, 'comum', SIMULATION);
    if (!r.ok) throw new Error(r.error);
    expect(countItem(r.inventory, 'carne')).toBe(1);
    expect(countItem(r.inventory, 'ervas')).toBe(0);
    expect(countItem(r.inventory, 'bife_temperado', 'comum')).toBe(1);
  });

  it('Bife não aceita Carne Incomum', () => {
    const r = cook(inv(['carne', 'incomum', 1], ['ervas', 'comum', 1]), RECIPES.bife_temperado, 'comum', SIMULATION);
    expect(r).toEqual({ ok: false, error: 'missing-ingredients' });
  });

  it('Filé à Especiarias tem a raridade da Carne e usa a Especiaria mais comum disponível', () => {
    const start = inv(['carne', 'epico', 1], ['especiarias', 'epico', 1], ['especiarias', 'raro', 1]);
    expect(planCook(start, RECIPES.file_especiarias, 'epico', SIMULATION.rarities)).toEqual([
      { itemId: 'carne', rarity: 'epico', quantity: 1 },
      { itemId: 'especiarias', rarity: 'raro', quantity: 1 },
    ]);
    expect(planCook(start, RECIPES.file_especiarias, 'raro', SIMULATION.rarities)).toBeNull();
    const r = cook(start, RECIPES.file_especiarias, 'epico', SIMULATION);
    expect(r.ok && countItem(r.inventory, 'file_especiarias', 'epico')).toBe(1);
  });

  it('Salada de Frutas exige 2 Frutas da mesma raridade', () => {
    const mixed = inv(['frutas', 'comum', 1], ['frutas', 'incomum', 1]);
    expect(cook(mixed, RECIPES.salada_frutas, 'comum', SIMULATION).ok).toBe(false);
    expect(cook(mixed, RECIPES.salada_frutas, 'incomum', SIMULATION).ok).toBe(false);
    const r = cook(inv(['frutas', 'incomum', 2]), RECIPES.salada_frutas, 'incomum', SIMULATION);
    expect(r.ok && countItem(r.inventory, 'salada_frutas', 'incomum')).toBe(1);
  });

  it('prato empilha até 10 no estoque e não cozinha se não couber', () => {
    const small = { ...SIMULATION, inventory: { slotCount: 2, maxStack: 10 } };
    let i = createInventory(small.inventory);
    i = addItem(i, 'carne', 'comum', 1, small.inventory).inventory;
    i = addItem(i, 'ervas', 'comum', 1, small.inventory).inventory;
    // Os dois slots estão ocupados, mas cozinhar libera os dois ingredientes.
    const ok = cook(i, RECIPES.bife_temperado, 'comum', small);
    expect(ok.ok).toBe(true);

    let full = createInventory(small.inventory);
    full = addItem(full, 'carne', 'comum', 10, small.inventory).inventory;
    full = addItem(full, 'ervas', 'comum', 10, small.inventory).inventory;
    expect(cook(full, RECIPES.bife_temperado, 'comum', small)).toEqual({ ok: false, error: 'inventory-full' });
  });
});

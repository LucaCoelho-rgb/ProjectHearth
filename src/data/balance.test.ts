import { describe, expect, it } from 'vitest';
import { AREAS, AREA_IDS, STARTING_AREA } from './areas';
import { GENERATOR_IDS, PHASE_IDS } from '../core/state';
import { CLOCK, GENERATORS, INVENTORY, STARTING_RESOURCES } from './balance';
import { ITEMS, ITEM_IDS } from './items';
import { RARITIES, RARITY_IDS } from './rarities';

describe('balance', () => {
  it('começa com 20 de ouro, que compra o primeiro Caçador e o primeiro Coletor', () => {
    expect(STARTING_RESOURCES.gold).toBe(20);
    expect(STARTING_RESOURCES.gold).toBeGreaterThanOrEqual(GENERATORS.hunter.baseCost + GENERATORS.gatherer.baseCost);
  });

  it('Dia 60s, Noite até 45s; estoque 20 slots × 10', () => {
    expect(CLOCK.phases.day.durationSeconds).toBe(60);
    expect(CLOCK.phases.night.durationSeconds).toBe(45);
    expect(INVENTORY).toEqual({ slotCount: 20, maxStack: 10 });
  });

  it('tem config para cada gerador, fase, item e raridade, com ids consistentes', () => {
    for (const id of GENERATOR_IDS) expect(GENERATORS[id].id).toBe(id);
    for (const id of PHASE_IDS) expect(CLOCK.phases[id].id).toBe(id);
    for (const id of ITEM_IDS) expect(ITEMS[id].id).toBe(id);
    for (const id of RARITY_IDS) expect(RARITIES[id].id).toBe(id);
  });

  it('pesos de raridade são 60/25/10/5', () => {
    expect(RARITY_IDS.map((id) => RARITIES[id].dropWeight)).toEqual([60, 25, 10, 5]);
  });

  it('a 1ª ação garantida de cada gerador é um item/raridade válido que ele produz', () => {
    for (const id of GENERATOR_IDS) {
      const { firstAction } = GENERATORS[id];
      expect(AREAS[STARTING_AREA].outputs[id]).toContain(firstAction.itemId);
      expect(ITEMS[firstAction.itemId].rarities).toContain(firstAction.rarity);
    }
  });

  it('cada gerador traz algo em cada área, e cada raridade sai de alguma área', () => {
    // Com as Colinas (2026-12-14) uma área pode não ter todas as raridades de um gerador:
    // o sorteio cai na raridade mais próxima que a área tem (ver rollDrop).
    for (const id of GENERATOR_IDS) {
      for (const area of AREA_IDS) expect(AREAS[area].outputs[id].length).toBeGreaterThan(0);
      for (const rarity of RARITY_IDS) {
        const somewhere = AREA_IDS.some((area) =>
          AREAS[area].outputs[id].some((item) => ITEMS[item].rarities.includes(rarity)),
        );
        expect(somewhere).toBe(true);
      }
    }
  });

  it('todo ingrediente vem de alguma área', () => {
    const collected = new Set(AREA_IDS.flatMap((area) => GENERATOR_IDS.flatMap((id) => AREAS[area].outputs[id])));
    const ingredients = Object.values(ITEMS).filter((item) => item.kind === 'ingredient');
    expect(ingredients.filter((item) => !collected.has(item.id)).map((item) => item.id)).toEqual([]);
  });
});

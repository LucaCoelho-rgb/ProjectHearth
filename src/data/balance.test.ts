import { describe, expect, it } from 'vitest';
import { GENERATOR_IDS, PHASE_IDS } from '../core/state';
import { CLOCK, GENERATORS, INVENTORY, STARTING_RESOURCES } from './balance';
import { ITEMS, ITEM_IDS } from './items';
import { RARITIES, RARITY_IDS } from './rarities';

describe('balance', () => {
  it('começa com 20 de ouro, que compra o primeiro Caçador e o primeiro Coletor', () => {
    expect(STARTING_RESOURCES.gold).toBe(20);
    expect(STARTING_RESOURCES.gold).toBeGreaterThanOrEqual(
      GENERATORS.hunter.baseCost + GENERATORS.gatherer.baseCost,
    );
  });

  it('Dia 60s, Noite 30s; estoque 20 slots × 10', () => {
    expect(CLOCK.phases.day.durationSeconds).toBe(60);
    expect(CLOCK.phases.night.durationSeconds).toBe(30);
    expect(INVENTORY).toEqual({ slotCount: 20, maxStack: 10 });
  });

  it('tem config para cada gerador, fase, item e raridade, com ids consistentes', () => {
    for (const id of GENERATOR_IDS) expect(GENERATORS[id].id).toBe(id);
    for (const id of PHASE_IDS) expect(CLOCK.phases[id].id).toBe(id);
    for (const id of ITEM_IDS) expect(ITEMS[id].id).toBe(id);
    for (const id of RARITY_IDS) expect(RARITIES[id].id).toBe(id);
  });

  it('pesos de raridade são 50/25/15/10', () => {
    expect(RARITY_IDS.map((id) => RARITIES[id].dropWeight)).toEqual([50, 25, 15, 10]);
  });

  it('a 1ª ação garantida de cada gerador é um item/raridade válido que ele produz', () => {
    for (const id of GENERATOR_IDS) {
      const { firstAction, outputs } = GENERATORS[id];
      expect(outputs).toContain(firstAction.itemId);
      expect(ITEMS[firstAction.itemId].rarities).toContain(firstAction.rarity);
    }
  });

  it('cada raridade tem ao menos um item possível em cada gerador', () => {
    for (const id of GENERATOR_IDS) {
      for (const rarity of RARITY_IDS) {
        expect(GENERATORS[id].outputs.some((item) => ITEMS[item].rarities.includes(rarity))).toBe(true);
      }
    }
  });
});

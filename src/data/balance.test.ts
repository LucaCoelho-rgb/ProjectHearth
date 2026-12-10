import { describe, expect, it } from 'vitest';
import { GENERATOR_IDS, PHASE_IDS } from '../core/state';
import { CLOCK, GENERATORS, STARTING_RESOURCES } from './balance';

// Testes de sanidade dos dados. Os testes de lógica entram junto com a implementação.
describe('balance', () => {
  it('começa com 20 de ouro', () => {
    expect(STARTING_RESOURCES.gold).toBe(20);
  });

  it('ouro inicial compra o primeiro Caçador e o primeiro Garçom', () => {
    const firstPurchases = GENERATORS.hunter.baseCost + GENERATORS.waiter.baseCost;
    expect(STARTING_RESOURCES.gold).toBeGreaterThanOrEqual(firstPurchases);
  });

  it('tem config para cada gerador e fase, com ids consistentes', () => {
    for (const id of GENERATOR_IDS) expect(GENERATORS[id].id).toBe(id);
    for (const id of PHASE_IDS) expect(CLOCK.phases[id].id).toBe(id);
  });

  it('Caçador é resolvido antes do Garçom', () => {
    expect(GENERATORS.hunter.order).toBeLessThan(GENERATORS.waiter.order);
  });
});

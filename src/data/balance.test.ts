import { describe, expect, it } from 'vitest';
import { GENERATOR_IDS, PHASE_IDS } from '../core/state';
import { CLOCK, GENERATORS, STARTING_RESOURCES } from './balance';

// Testes de sanidade dos dados. Os testes de lógica entram junto com a implementação.
describe('balance', () => {
  it('começa com 10 de ouro', () => {
    expect(STARTING_RESOURCES.gold).toBe(10);
  });

  it('tem config para cada gerador e fase, com ids consistentes', () => {
    for (const id of GENERATOR_IDS) expect(GENERATORS[id].id).toBe(id);
    for (const id of PHASE_IDS) expect(CLOCK.phases[id].id).toBe(id);
  });

  it('Caçador é resolvido antes do Garçom', () => {
    expect(GENERATORS.hunter.order).toBeLessThan(GENERATORS.waiter.order);
  });
});

import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/balance';
import { applyAction } from './actions';
import { addItem } from './inventory';
import { createInitialState } from './state';

describe('ações', () => {
  it('contratar desconta o custo, adiciona unidade e já começa uma ação de 3–6s', () => {
    const r = applyAction(createInitialState(), { type: 'buyGenerator', generatorId: 'hunter' }, SIMULATION);
    expect(r.ok).toBe(true);
    expect(r.state.resources.gold).toBe(10);
    expect(r.state.generators.hunter.owned).toBe(1);
    const [timer] = r.state.generators.hunter.timers;
    expect(timer).toBeGreaterThanOrEqual(3);
    expect(timer).toBeLessThan(6);
    expect(r.state.rngSeed).not.toBe(createInitialState().rngSeed);
  });

  it('ouro inicial contrata um Caçador e um Coletor', () => {
    let s = createInitialState();
    s = applyAction(s, { type: 'buyGenerator', generatorId: 'hunter' }, SIMULATION).state;
    const r = applyAction(s, { type: 'buyGenerator', generatorId: 'gatherer' }, SIMULATION);
    expect(r.ok).toBe(true);
    expect(r.state.resources.gold).toBe(0);
  });

  it('recusa compra sem ouro suficiente e mantém o estado', () => {
    const s = { ...createInitialState(), resources: { gold: 9 } };
    const r = applyAction(s, { type: 'buyGenerator', generatorId: 'gatherer' }, SIMULATION);
    expect(r).toEqual({ ok: false, error: 'insufficient-resources', state: s });
  });

  it('pausa e continua', () => {
    const s = createInitialState();
    expect(s.isPaused).toBe(true);
    const r = applyAction(s, { type: 'setPaused', paused: false }, SIMULATION);
    expect(r.state.isPaused).toBe(false);
  });

  it('pular para a Noite só funciona de Dia', () => {
    const r = applyAction(createInitialState(), { type: 'skipToNight' }, SIMULATION);
    expect(r.state.clock).toEqual({ phase: 'night', phaseRemaining: 30, dayNumber: 1 });
    const again = applyAction(r.state, { type: 'skipToNight' }, SIMULATION);
    expect(again.ok).toBe(false);
    expect(again.ok === false && again.error).toBe('not-day');
  });

  it('descarta itens do estoque', () => {
    const s = createInitialState();
    s.inventory = addItem(s.inventory, 'carne', 'comum', 3, SIMULATION.inventory).inventory;
    const one = applyAction(s, { type: 'discardSlot', slotIndex: 0, quantity: 1 }, SIMULATION);
    expect(one.state.inventory[0]?.quantity).toBe(2);
    const all = applyAction(one.state, { type: 'discardSlot', slotIndex: 0 }, SIMULATION);
    expect(all.state.inventory[0]).toBeNull();
    expect(applyAction(all.state, { type: 'discardSlot', slotIndex: 0 }, SIMULATION).ok).toBe(false);
  });

  it('hard reset volta ao estado inicial (com nova semente)', () => {
    const s = { ...createInitialState(), elapsedSeconds: 999, resources: { gold: 500 } };
    const r = applyAction(s, { type: 'hardReset' }, SIMULATION).state;
    expect({ ...r, rngSeed: 0 }).toEqual({ ...createInitialState(), rngSeed: 0 });
    expect(r.rngSeed).not.toBe(s.rngSeed);
  });
});

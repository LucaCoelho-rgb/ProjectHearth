import { describe, expect, it } from 'vitest';
import { applyAction } from './actions';
import { createInitialState } from './state';

describe('ações', () => {
  it('compra desconta o custo e incrementa a quantidade', () => {
    const r = applyAction(createInitialState(), { type: 'buyGenerator', generatorId: 'hunter' });
    expect(r.ok).toBe(true);
    expect(r.state.resources.gold).toBe(10);
    expect(r.state.generators.hunter.owned).toBe(1);
  });

  it('ouro inicial compra um Caçador e um Garçom', () => {
    let s = createInitialState();
    s = applyAction(s, { type: 'buyGenerator', generatorId: 'hunter' }).state;
    const r = applyAction(s, { type: 'buyGenerator', generatorId: 'waiter' });
    expect(r.ok).toBe(true);
    expect(r.state.resources.gold).toBe(0);
  });

  it('recusa compra sem ouro suficiente e mantém o estado', () => {
    const s = { ...createInitialState(), resources: { ingredients: 0, gold: 9 } };
    const r = applyAction(s, { type: 'buyGenerator', generatorId: 'waiter' });
    expect(r).toEqual({ ok: false, error: 'insufficient-resources', state: s });
  });

  it('hard reset volta ao estado inicial', () => {
    const s = { ...createInitialState(), elapsedSeconds: 999, resources: { ingredients: 5, gold: 500 } };
    expect(applyAction(s, { type: 'hardReset' }).state).toEqual(createInitialState());
  });
});

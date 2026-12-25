import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import { applyAction } from './actions';
import { addItem } from './inventory';
import { createInitialState } from './state';
import { RECIPE_IDS } from '../data/recipes';

describe('ações', () => {
  it('contratar desconta o custo, adiciona unidade e já começa uma ação de 6–8s', () => {
    const r = applyAction(createInitialState(), { type: 'buyGenerator', generatorId: 'hunter' }, SIMULATION);
    expect(r.ok).toBe(true);
    expect(r.state.resources.gold).toBe(10);
    expect(r.state.generators.hunter.owned).toBe(1);
    const [timer] = r.state.generators.hunter.timers;
    expect(timer).toBeGreaterThanOrEqual(6);
    expect(timer).toBeLessThan(8);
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
    expect(r.state.clock).toEqual({ phase: 'night', phaseRemaining: 45, dayNumber: 1 });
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
    expect({ ...r, rngSeed: 0, runSeed: 0 }).toEqual({ ...createInitialState(), rngSeed: 0, runSeed: 0 });
    expect(r.rngSeed).not.toBe(s.rngSeed);
    expect(r.runSeed).not.toBe(s.runSeed);
  });

  it('hard reset apaga também o meta', () => {
    const s = createInitialState();
    s.meta = { prestigePoints: 7, relics: { x: 2 }, records: { runs: 3, bestScore: 900, bestNights: 9 } };
    expect(applyAction(s, { type: 'hardReset' }, SIMULATION).state.meta).toEqual(createInitialState().meta);
  });

  it('nova partida zera a run, mantém o meta, soma o prestígio e registra os recordes da run que acabou', () => {
    const s = createInitialState();
    s.meta = { prestigePoints: 7, relics: { x: 2 }, records: { runs: 3, bestScore: 900, bestNights: 9 } };
    s.elapsedSeconds = 500;
    s.resources.gold = 500;
    s.defense = { ...s.defense, nightsSurvived: 12, defeated: true };
    s.stats.enemiesDefeated = 30;
    s.stats.totalGold = 1000;
    const r = applyAction(s, { type: 'newRun' }, SIMULATION);
    expect(r.ok).toBe(true);
    // 12 × 100 + 30 × 10 + 1000 ÷ 10 = 1600 → ⌊√(1600 ÷ 50)⌋ = 5 PP
    expect(r.state.meta).toEqual({
      prestigePoints: 7 + 5,
      relics: { x: 2 },
      records: { runs: 4, bestScore: 1600, bestNights: 12 },
    });
    expect({ ...r.state, rngSeed: 0, runSeed: 0, meta: null }).toEqual({
      ...createInitialState(),
      rngSeed: 0,
      runSeed: 0,
      meta: null,
    });
  });

  it('nova partida com semente fixa repete o mesmo começo', () => {
    const s = createInitialState();
    const a = applyAction(s, { type: 'newRun', seed: 12345 }, SIMULATION).state;
    const b = applyAction({ ...s, rngSeed: 999 }, { type: 'newRun', seed: 12345 }, SIMULATION).state;
    expect(a.runSeed).toBe(12345);
    expect(b).toEqual(a);
    expect(a.defense.nextWave).toEqual(createInitialState(12345).defense.nextWave);
  });

  it('nova partida no meio da run (sem derrota) converte a pontuação igual à derrota', () => {
    const s = createInitialState();
    s.elapsedSeconds = 100;
    s.defense = { ...s.defense, nightsSurvived: 2 };
    // 2 × 100 = 200 → ⌊√4⌋ = 2 PP
    expect(applyAction(s, { type: 'newRun' }, SIMULATION).state.meta.prestigePoints).toBe(2);
  });

  it('nova partida sem ter jogado não conta como run', () => {
    const s = createInitialState();
    expect(applyAction(s, { type: 'newRun' }, SIMULATION).state.meta).toEqual(s.meta);
  });
});

describe('cozinha e cardápio', () => {
  const withBifeIngredients = () => {
    const s = createInitialState();
    s.inventory = addItem(s.inventory, 'carne', 'comum', 1, SIMULATION.inventory).inventory;
    s.inventory = addItem(s.inventory, 'ervas', 'comum', 1, SIMULATION.inventory).inventory;
    return s;
  };

  it('começa conhecendo só o Bife Temperado, com o cardápio de 2 slots vazio', () => {
    const s = createInitialState();
    expect(s.knownRecipes).toEqual(['bife_temperado']);
    expect(s.menu).toEqual([null, null]);
  });

  it('pede um Bife: consome os ingredientes e põe na fila da cozinha', () => {
    const r = applyAction(
      withBifeIngredients(),
      { type: 'cook', recipeId: 'bife_temperado', rarity: 'comum' },
      SIMULATION,
    );
    expect(r.ok).toBe(true);
    expect(r.state.inventory.filter(Boolean)).toEqual([]);
    expect(r.state.kitchen.queue).toMatchObject([{ recipeId: 'bife_temperado', rarity: 'comum' }]);
    const cancel = applyAction(r.state, { type: 'cancelCook', index: 0 }, SIMULATION);
    expect(cancel.state.kitchen.queue).toEqual([]);
    expect(cancel.state.inventory.filter(Boolean)).toHaveLength(2);
    const again = applyAction(r.state, { type: 'cook', recipeId: 'bife_temperado', rarity: 'comum' }, SIMULATION);
    expect(again.ok === false && again.error).toBe('missing-ingredients');
  });

  it('não cozinha receita desconhecida', () => {
    const s = { ...withBifeIngredients(), knownRecipes: [] };
    const r = applyAction(s, { type: 'cook', recipeId: 'bife_temperado', rarity: 'comum' }, SIMULATION);
    expect(r.ok === false && r.error).toBe('unknown-recipe');
  });

  const withDishes = () => {
    const s = { ...createInitialState(), knownRecipes: [...RECIPE_IDS] };
    s.inventory = addItem(s.inventory, 'bife_temperado', 'comum', 1, SIMULATION.inventory).inventory;
    s.inventory = addItem(s.inventory, 'salada_frutas', 'comum', 1, SIMULATION.inventory).inventory;
    return s;
  };

  it('só aceita no cardápio prato que está pronto; ele fica lá quando o estoque zera', () => {
    const empty = applyAction(
      createInitialState(),
      { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado' },
      SIMULATION,
    );
    expect(empty.ok === false && empty.error).toBe('no-stock');
    let s = applyAction(
      withDishes(),
      { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado' },
      SIMULATION,
    ).state;
    s = applyAction(s, { type: 'discardSlot', slotIndex: 0 }, SIMULATION).state;
    expect(s.menu[0]?.recipeId).toBe('bife_temperado');
    // Reescolher o mesmo prato no mesmo slot continua valendo sem estoque.
    expect(applyAction(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado' }, SIMULATION).ok).toBe(true);
  });

  it('põe receita no cardápio, ajusta preço e esvazia o slot', () => {
    let s = withDishes();
    s = applyAction(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado' }, SIMULATION).state;
    expect(s.menu[0]).toEqual({ recipeId: 'bife_temperado', prices: {} });
    s = applyAction(s, { type: 'setMenuPrice', slotIndex: 0, rarity: 'comum', price: 7 }, SIMULATION).state;
    expect(s.menu[0]?.prices).toEqual({ comum: 7 });
    s = applyAction(s, { type: 'setMenuPrice', slotIndex: 0, rarity: 'comum', price: 99 }, SIMULATION).state;
    expect(s.menu[0]?.prices).toEqual({ comum: 12 });
    s = applyAction(s, { type: 'setMenuPrice', slotIndex: 0, rarity: 'comum', price: 0 }, SIMULATION).state;
    expect(s.menu[0]?.prices).toEqual({ comum: 3 });
    // Voltar ao recomendado (6g) desfaz a escolha: o preço acompanha o recomendado.
    const back = applyAction(s, { type: 'setMenuPrice', slotIndex: 0, rarity: 'comum', price: 6 }, SIMULATION).state;
    expect(back.menu[0]?.prices).toEqual({});
    // Reescolher o mesmo prato mantém o preço; outro prato começa no recomendado.
    s = applyAction(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado' }, SIMULATION).state;
    expect(s.menu[0]?.prices).toEqual({ comum: 3 });
    s = applyAction(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'salada_frutas' }, SIMULATION).state;
    expect(s.menu[0]).toEqual({ recipeId: 'salada_frutas', prices: {} });
    s = applyAction(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: null }, SIMULATION).state;
    expect(s.menu).toEqual([null, null]);
  });

  it('recusa receita repetida, slot inexistente e preço em slot vazio', () => {
    let s = withDishes();
    s = applyAction(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado' }, SIMULATION).state;
    const dup = applyAction(s, { type: 'setMenuSlot', slotIndex: 1, recipeId: 'bife_temperado' }, SIMULATION);
    expect(dup.ok === false && dup.error).toBe('already-on-menu');
    const bad = applyAction(s, { type: 'setMenuSlot', slotIndex: 2, recipeId: 'salada_frutas' }, SIMULATION);
    expect(bad.ok === false && bad.error).toBe('invalid-menu-slot');
    const price = applyAction(s, { type: 'setMenuPrice', slotIndex: 1, rarity: 'comum', price: 6 }, SIMULATION);
    expect(price.ok === false && price.error).toBe('invalid-menu-slot');
    // Bife só existe comum.
    const rarity = applyAction(s, { type: 'setMenuPrice', slotIndex: 0, rarity: 'raro', price: 6 }, SIMULATION);
    expect(rarity.ok === false && rarity.error).toBe('invalid-price');
    const nan = applyAction(s, { type: 'setMenuPrice', slotIndex: 0, rarity: 'comum', price: NaN }, SIMULATION);
    expect(nan.ok === false && nan.error).toBe('invalid-price');
  });
});

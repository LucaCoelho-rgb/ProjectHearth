import { describe, expect, it } from 'vitest';
import { CLOCK } from '../data/balance';
import { SIMULATION } from '../data/simulation';
import { addItem } from './inventory';
import {
  formatCombatLog,
  selectClock,
  selectCollectionAreas,
  selectDefense,
  selectGenerators,
  selectInventory,
  selectKitchen,
  selectHeroes,
  selectKitchenQueue,
  selectMenu,
  selectTavern,
} from './selectors';
import { RECIPE_IDS } from '../data/recipes';
import { createInitialState } from './state';

/** Estado inicial já conhecendo as 4 receitas (as outras chegam por marcos de noite). */
const allRecipes = () => ({ ...createInitialState(), knownRecipes: [...RECIPE_IDS] });

describe('selectGenerators', () => {
  it('expõe quantidade, próximo custo, itens e próxima entrega', () => {
    const state = createInitialState();
    state.isPaused = false;
    state.generators.hunter = { owned: 1, timers: [4.2], firstActionDone: false, areas: ['floresta'] };
    state.resources.gold = 10;
    const [hunter, gatherer] = selectGenerators(state, SIMULATION);
    expect(hunter).toMatchObject({
      id: 'hunter',
      name: 'Caçador',
      owned: 1,
      nextCost: 11,
      affordable: false,
      active: true,
      outputNames: ['Carne'],
      nextDeliveryIn: 5,
    });
    expect(gatherer).toMatchObject({
      id: 'gatherer',
      name: 'Coletor',
      nextCost: 10,
      affordable: true,
      nextDeliveryIn: null,
    });
    expect(hunter!.units).toEqual([{ index: 0, areaId: 'floresta', outputNames: ['Carne'], nextDeliveryIn: 5 }]);
    expect(gatherer!.units).toEqual([]);
    expect(selectCollectionAreas(state, SIMULATION)).toEqual({
      areas: [
        { id: 'floresta', name: 'Floresta' },
        { id: 'colinas', name: 'Colinas' },
      ],
      defaultArea: 'floresta',
    });
  });

  it('o Coletor lista só o que as receitas conhecidas usam (regra do v0.2.9)', () => {
    const state = createInitialState(); // só o Bife: Carne + Ervas
    state.generators.gatherer = { owned: 1, timers: [5], firstActionDone: true, areas: ['floresta'] };
    const gatherer = () => selectGenerators(state, SIMULATION)[1]!;
    expect(gatherer().outputNames).toEqual(['Ervas']);
    expect(gatherer().units[0]!.outputNames).toEqual(['Ervas']);

    state.knownRecipes = [...state.knownRecipes, 'salada_frutas'];
    expect(gatherer().outputNames).toEqual(['Ervas', 'Frutas']);

    const semRegra = { ...SIMULATION, collection: { ...SIMULATION.collection, onlyKnownRecipeIngredients: false } };
    expect(selectGenerators(state, semRegra)[1]!.outputNames).toEqual(['Ervas', 'Frutas', 'Cevada']);

    // Nas Colinas o Coletor traz Ervas Finas e Especiarias (Luca, 2026-12-14).
    state.generators.gatherer.areas = ['colinas'];
    expect(selectGenerators(state, semRegra)[1]!.units[0]!.outputNames).toEqual(['Ervas Finas', 'Especiarias']);
  });

  it('inativos à noite ou pausados', () => {
    const state = createInitialState();
    expect(selectGenerators(state, SIMULATION).every((g) => !g.active)).toBe(true);
    state.isPaused = false;
    state.clock.phase = 'night';
    expect(selectGenerators(state, SIMULATION).every((g) => !g.active)).toBe(true);
  });
});

describe('selectClock', () => {
  it('começa pausado, com o tempo cheio e podendo pular para a Noite', () => {
    expect(selectClock(createInitialState(), CLOCK)).toEqual({
      phase: 'day',
      secondsRemaining: 60,
      progress: 0,
      dayNumber: 1,
      isPaused: true,
      canSkipToNight: true,
      canSkipToDay: false,
    });
  });

  it('Pular para o Dia só à noite e com a onda toda derrotada', () => {
    const state = createInitialState();
    state.clock.phase = 'night';
    const cleared = {
      night: 1,
      heroes: [],
      enemies: [],
      pending: [],
      nextUid: 1,
      log: [],
      kills: 2,
      gold: 0,
      xp: 0,
      talents: [],
      drops: 0,
      tavernDamage: 0,
    };
    state.defense.combat = cleared;
    expect(selectClock(state, CLOCK).canSkipToDay).toBe(true);
    state.defense.combat = { ...cleared, pending: [{ enemyId: 'esqueleto', in: 1 } as never] };
    expect(selectClock(state, CLOCK).canSkipToDay).toBe(false);
    state.clock.phase = 'day';
    state.defense.combat = null;
    expect(selectClock(state, CLOCK).canSkipToDay).toBe(false);
  });

  it('arredonda o tempo restante para cima e calcula o progresso', () => {
    const state = createInitialState();
    state.clock.phaseRemaining = 14.2;
    expect(selectClock(state, CLOCK)).toMatchObject({ secondsRemaining: 15 });
    expect(selectClock(state, CLOCK).progress).toBeCloseTo(1 - 14.2 / 60);
  });
});

describe('selectInventory', () => {
  it('mostra nomes, raridade, tags e ocupação', () => {
    const state = createInitialState();
    state.inventory = addItem(state.inventory, 'ervas', 'comum', 3, SIMULATION.inventory).inventory;
    const view = selectInventory(state, SIMULATION);
    expect(view).toMatchObject({ used: 1, capacity: 20, maxStack: 10, itemsLost: 0 });
    expect(view.slots[0]).toEqual({
      index: 0,
      itemId: 'ervas',
      name: 'Ervas',
      rarity: 'comum',
      rarityName: 'Comum',
      quantity: 3,
      tags: ['Terroso'],
      gear: null,
    });
    expect(view.slots[1]).toBeNull();
  });
});

describe('cozinha, cardápio e salão', () => {
  it('selectKitchen mostra receitas, exigências e se dá para cozinhar', () => {
    const state = allRecipes();
    state.inventory = addItem(state.inventory, 'carne', 'comum', 1, SIMULATION.inventory).inventory;
    state.inventory = addItem(state.inventory, 'ervas', 'comum', 2, SIMULATION.inventory).inventory;
    const [bife, , file] = selectKitchen(state, SIMULATION);
    expect(bife).toMatchObject({ recipeId: 'bife_temperado', name: 'Bife Temperado', tags: ['Terroso'] });
    expect(bife!.options[0]).toMatchObject({ rarity: 'comum', canCook: true, blocker: null, inStock: 0 });
    expect(bife!.options[0]!.requirements).toEqual([
      { itemId: 'carne', name: 'Carne', quantity: 1, rarityNames: ['Comum'], have: 1 },
      { itemId: 'ervas', name: 'Ervas', quantity: 1, rarityNames: ['Comum'], have: 2 },
    ]);
    expect(file!.options.map((o) => [o.rarity, o.canCook, o.blocker])).toEqual([
      ['raro', false, 'missing-ingredients'],
      ['epico', false, 'missing-ingredients'],
    ]);
    expect(file!.options[1]!.requirements[1]!.rarityNames).toEqual(['Raro', 'Épico']);
  });

  it('selectMenu mostra preço por raridade, chance e estoque', () => {
    const state = allRecipes();
    state.menu = [{ recipeId: 'salada_frutas', prices: { comum: 12 } }, null];
    state.inventory = addItem(state.inventory, 'salada_frutas', 'comum', 3, SIMULATION.inventory).inventory;
    const view = selectMenu(state, SIMULATION);
    expect(view.slots[0]).toMatchObject({ name: 'Salada de Frutas', inStock: 3 });
    expect(view.slots[0]!.prices[0]!.entryChance).toBeCloseTo(0.6 * Math.exp(-1));
    expect(view.slots[0]!.prices.map((p) => p.price)).toEqual([12, 12]);
    expect(view.slots[0]!.prices[0]).toMatchObject({ recommended: 6, min: 3, max: 12, steps: [-1, 1], received: 12 });
    expect(view.slots[0]!.demand).toBe(1);
    state.menu = [{ recipeId: 'file_especiarias', prices: {} }, null];
    expect(selectMenu(state, SIMULATION).slots[0]!.prices.map((p) => p.steps)).toEqual([
      [-5, -1, 1, 5],
      [-5, -1, 1, 5],
    ]);
    expect(view.slots[1]).toMatchObject({ recipeId: null, inStock: 0 });
    expect(view.choices).toHaveLength(4);
  });

  it('selectTavern mostra o próximo cliente, quem está no salão e a lotação', () => {
    const state = createInitialState();
    const bife = { itemId: 'bife_temperado' as const, rarity: 'comum' as const, price: 6 };
    state.tavern = {
      nextCustomerIn: 3.2,
      nextTicket: 3,
      diners: [
        { items: [bife], price: 6, status: 'eating', ticket: 1, remaining: 1.5 },
        {
          items: [bife, { itemId: 'cerveja', rarity: 'comum', price: 4 }],
          price: 10,
          status: 'ordered',
          ticket: 2,
          remaining: 3,
        },
      ],
    };
    expect(selectTavern(state, SIMULATION)).toEqual({
      nextCustomerIn: 4,
      diners: [
        { names: 'Bife Temperado (Comum)', price: 6, status: 'eating', queued: false, secondsLeft: 2 },
        {
          names: 'Bife Temperado (Comum) + Cerveja (Comum)',
          price: 10,
          status: 'ordered',
          queued: false,
          secondsLeft: 3,
        },
      ],
      customersPassed: 0,
      customersServed: 0,
      customersTurnedAway: 0,
      goldEarned: 0,
      menuHasStock: false,
      occupancy: 2,
      capacity: 3,
    });
    state.clock.phase = 'night';
    expect(selectTavern(state, SIMULATION).nextCustomerIn).toBeNull();
  });
});

describe('lotes e fila da cozinha', () => {
  it('mostra 5x/10x só quando há ingredientes para o lote todo', () => {
    const state = createInitialState();
    state.inventory = addItem(state.inventory, 'carne', 'comum', 7, SIMULATION.inventory).inventory;
    state.inventory = addItem(state.inventory, 'ervas', 'comum', 7, SIMULATION.inventory).inventory;
    const bife = selectKitchen(state, SIMULATION)[0]!.options[0]!;
    expect(bife.batches).toEqual([1, 5]);
    expect(bife.cookSeconds).toEqual({ min: 3, max: 5 });
    state.inventory = addItem(state.inventory, 'carne', 'comum', 3, SIMULATION.inventory).inventory;
    state.inventory = addItem(state.inventory, 'ervas', 'comum', 3, SIMULATION.inventory).inventory;
    expect(selectKitchen(state, SIMULATION)[0]!.options[0]!.batches).toEqual([1, 5, 10]);
  });

  it('a fila mostra o prato no fogo, os seguintes e o tempo total', () => {
    const state = createInitialState();
    state.kitchen.queue = [
      { recipeId: 'bife_temperado', rarity: 'comum', ingredients: [], remaining: 2.5 },
      { recipeId: 'salada_frutas', rarity: 'incomum', ingredients: [], remaining: 7 },
    ];
    const view = selectKitchenQueue(state, SIMULATION);
    expect(view.totalSecondsLeft).toBe(10);
    // Com 3 linhas (Linhas de produção no nível 2), os dois cozinham juntos: vale o mais demorado.
    const upgraded = { ...state, upgrades: { ...state.upgrades, linhas: 2 } };
    expect(selectKitchenQueue(upgraded, SIMULATION).totalSecondsLeft).toBe(7);
    expect(view.orders.map((o) => [o.name, o.cooking, o.secondsLeft])).toEqual([
      ['Bife Temperado', true, 3],
      ['Salada de Frutas', false, 7],
    ]);
  });

  it('as escolhas do cardápio trazem quantos pratos prontos há', () => {
    const state = allRecipes();
    state.inventory = addItem(state.inventory, 'bife_temperado', 'comum', 2, SIMULATION.inventory).inventory;
    const choices = selectMenu(state, SIMULATION).choices;
    expect(choices.find((c) => c.recipeId === 'bife_temperado')?.inStock).toBe(2);
    expect(choices.find((c) => c.recipeId === 'salada_frutas')?.inStock).toBe(0);
  });
});

describe('heróis', () => {
  it('mostra equipe com stats finais, visitantes com taxa e chances de classe', () => {
    const state = createInitialState();
    state.resources.gold = 5;
    state.heroes.team = [
      {
        id: 1,
        classId: 'sacerdote',
        gender: 'f',
        name: 'Iara',
        rarity: 'raro',
        potential: {},
        level: 1,
        xp: 0,
        talents: [],
        equipment: { arma: null, armadura: null, acessorio: null },
        hungry: true,
        dead: false,
        mealCredit: false,
      },
    ];
    state.heroes.visitors = [
      {
        hero: {
          id: 2,
          classId: 'barbaro',
          gender: 'm',
          name: 'Bran',
          rarity: 'incomum',
          potential: {},
          level: 1,
          xp: 0,
          talents: [],
          equipment: { arma: null, armadura: null, acessorio: null },
          hungry: false,
          dead: false,
          mealCredit: false,
        },
        status: 'ready',
        timeLeft: 0,
        price: 6,
        dishId: 'carne_cozida_fina',
        ticket: 0,
        overnight: false,
      },
    ];
    const v = selectHeroes(state, SIMULATION);
    expect(v.team[0]).toMatchObject({
      className: 'Sacerdotisa',
      rarityName: 'Raro',
      likes: ['Doce'],
      hungry: true,
      goldUpkeep: 5,
    });
    // Raridade nos atributos (Força 5,2, Constituição 7,8, Agilidade 2,6); fome ×0,5 no ataque.
    expect(v.team[0]!.stats).toEqual({
      hp: 91,
      attack: 4,
      defense: 5,
      speed: 1,
      strength: 52,
      constitution: 78,
      agility: 26,
    });
    expect(v.visitors[0]).toMatchObject({
      className: 'Bárbaro',
      status: 'ready',
      fee: 10,
      canRecruit: false,
      blocker: 'gold',
      dishName: 'Carne Cozida Fina',
    });
    expect(v.upkeep).toEqual({ dishes: 1, gold: 5 });
    // Recém-recrutado não entra na conta do upkeep da 1ª noite.
    state.heroes.team = [{ ...state.heroes.team[0]!, mealCredit: true }];
    const credited = selectHeroes(state, SIMULATION);
    expect(credited.upkeep).toEqual({ dishes: 0, gold: 0 });
    expect(credited.team[0]!.mealCredit).toBe(true);
    expect(v.classOdds.map((o) => o.chance)).toEqual([0.25, 0.25, 0.25, 0.25]);
    expect(v.nextHeroIn).toBe(15);
  });
});

describe('defesa', () => {
  it('selectDefense mostra HP da taverna, próxima onda agrupada e próxima receita', () => {
    const state = createInitialState();
    const v = selectDefense(state, SIMULATION);
    expect(v).toMatchObject({
      tavernHp: 400,
      tavernMaxHp: 400,
      nightsSurvived: 0,
      defeated: false,
      night: 1,
      combat: null,
    });
    expect(v.nextWave).toEqual([
      { enemyId: 'esqueleto', name: 'Esqueleto', rarity: 'comum', rarityName: 'Comum', count: 2, boss: false },
    ]);
    expect(v.nextUnlock).toEqual({ night: 1, recipeName: 'Cerveja' });
  });

  it('formata o registro de combate', () => {
    expect(formatCombatLog({ kind: 'hit', actor: 'Esqueleto', target: 'Hilda', amount: 4 })).toBe(
      'Esqueleto acerta Hilda (4)',
    );
    expect(formatCombatLog({ kind: 'hit', actor: 'Hilda', target: 'Esqueleto', amount: 8, crit: true })).toBe(
      'Hilda acerta Esqueleto (8), crítico!',
    );
    expect(formatCombatLog({ kind: 'tavern', actor: 'Lich', amount: 14, ability: 'Nova Sombria' })).toBe(
      'Lich usa Nova Sombria na taverna (14)',
    );
    // A duração da Regeneração vem dos dados (entrada antiga, sem duração, só omite).
    expect(formatCombatLog({ kind: 'regen', actor: 'Iara', amount: 30, ability: 'Regeneração', seconds: 8 })).toBe(
      'Iara usa Regeneração: +30 HP em 8s',
    );
    expect(formatCombatLog({ kind: 'regen', actor: 'Iara', amount: 30, ability: 'Regeneração' })).toBe(
      'Iara usa Regeneração: +30 HP',
    );
    // Valores com resto de ponto flutuante aparecem arredondados (no máximo 1 casa).
    expect(
      formatCombatLog({
        kind: 'heal',
        actor: 'Gaia',
        target: 'Bran',
        amount: 20.00000007,
        ability: 'Luz Restauradora',
      }),
    ).toBe('Gaia usa Luz Restauradora: Bran +20 HP');
    expect(formatCombatLog({ kind: 'shield', actor: 'Bran', amount: 25.46, ability: 'Escudo Sagrado' })).toBe(
      'Bran usa Escudo Sagrado: escudo de 25,5 na equipe',
    );
  });

  it('formata cada linha do registro uma vez só (mesmo objeto, mesmo texto)', () => {
    const entry = { kind: 'down' as const, actor: 'Zumbi' };
    const first = formatCombatLog(entry);
    entry.actor = 'Outro'; // entradas não mudam no jogo; aqui só prova que o texto veio do cache
    expect(formatCombatLog(entry)).toBe(first);
  });
});

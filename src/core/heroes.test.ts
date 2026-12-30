import { describe, expect, it } from 'vitest';
import { HEROES } from '../data/balance';
import { SIMULATION } from '../data/simulation';
import { ENEMY_STAT_RULES, HERO_CLASSES, HERO_STAT_RULES } from '../data/heroes';
import { computeStatsStaged, statBreakdown } from './stats';
import { applyAction } from './actions';
import {
  applyUpkeep,
  classWeights,
  createHeroes,
  heroStats,
  makeHero,
  menuTags,
  rollHeroArrival,
  seatWaitingHeroes,
  type Hero,
  type HeroesState,
} from './heroes';
import { addItem, countItem, createInventory } from './inventory';
import { step } from './loop';
import { selectHeroes } from './selectors';
import { createInitialState, type GameState } from './state';
import { fixedRng } from './test-utils';

const hero = (over: Partial<Hero> = {}): Hero => ({
  id: 1,
  classId: 'druida',
  gender: 'f',
  name: 'Alba',
  rarity: 'comum',
  potential: {},
  level: 1,
  xp: 0,
  talents: [],
  equipment: { arma: null, armadura: null, acessorio: null },
  hungry: false,
  dead: false,
  mealCredit: false,
  ...over,
});

const act = (s: GameState, a: Parameters<typeof applyAction>[1]) => {
  const r = applyAction(s, a, SIMULATION);
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

describe('stats com modificadores', () => {
  it('final = (base + flat) × (1 + percent) × multiplicadores', () => {
    const base = { hp: 100, attack: 10, defense: 8, speed: 1, strength: 0, constitution: 0, agility: 0 };
    expect(computeStatsStaged({ base }, HERO_STAT_RULES)).toEqual(base);
    expect(
      computeStatsStaged(
        {
          base,
          modifiers: [
            { source: 'raça:orc', stat: 'attack', flat: 2 },
            { source: 'raridade', stat: 'attack', percent: 0.5 },
            { source: 'equip', stat: 'defense', percent: -0.25 },
            { source: 'fome', stat: 'hp', multiplier: 0.5 },
          ],
        },
        HERO_STAT_RULES,
      ),
    ).toEqual({ hp: 50, attack: 18, defense: 6, speed: 1, strength: 0, constitution: 0, agility: 0 });
  });

  it('etapas: Potencial → raridade → fontes → multiplicadores, com detalhamento por fonte', () => {
    const b = statBreakdown(
      'attack',
      {
        base: { hp: 100, attack: 10, defense: 8, speed: 1, strength: 0, constitution: 0, agility: 0 },
        potential: { attack: 0.2 },
        rarityBonus: 0.5,
        modifiers: [
          { source: 'nível', stat: 'attack', flat: 2 },
          { source: 'relíquia', stat: 'attack', percent: 0.1 },
          { source: 'fome', stat: 'attack', multiplier: 0.5 },
        ],
      },
      ENEMY_STAT_RULES, // o motor é o mesmo; aqui o ATQ ainda recebe Potencial e raridade
    );
    // ((10 × 1,2 × 1,5) + 2) × 1,1 × 0,5 = 11
    expect(b.afterPotential).toBeCloseTo(12);
    expect(b.afterRarity).toBeCloseTo(18);
    expect(b.flat).toEqual([{ source: 'nível', value: 2 }]);
    expect(b.percent).toEqual([{ source: 'relíquia', value: 0.1 }]);
    expect(b.multipliers).toEqual([{ source: 'fome', value: 0.5 }]);
    expect(b.final).toBe(11);
  });

  it('velocidade recebe o Potencial, mas fica fora da raridade', () => {
    const b = statBreakdown(
      'speed',
      {
        base: { hp: 1, attack: 1, defense: 1, speed: 1.1, strength: 0, constitution: 0, agility: 0 },
        potential: { speed: 0.1 },
        rarityBonus: 0.5,
      },
      HERO_STAT_RULES,
    );
    expect(b.final).toBe(1.21);
  });

  it('herói novo é neutro (Potencial 0, nível 1); raridade vem dos dados e fome tira 50% do ataque final', () => {
    const h = makeHero(1, 'paladino', 'incomum', fixedRng(0, 0), SIMULATION);
    expect(h.potential).toEqual({ speed: 0, strength: 0, constitution: 0, agility: 0 });
    expect([h.level, h.xp]).toEqual([1, 0]);
    // A raridade sobe os atributos: Força 69, Constituição 115 → HP 130 × 1,15, ATQ 13,33 × 0,69,
    // DEF 12 × (1 + 0,66 × 0,15).
    expect(heroStats(h, SIMULATION)).toEqual({
      hp: 150,
      attack: 9,
      defense: 13,
      speed: 0.9,
      strength: 69,
      constitution: 115,
      agility: 23,
    });
    expect(heroStats({ ...h, hungry: true }, SIMULATION).attack).toBe(5); // 9,2 × 0,5 = 4,6
    const epico = makeHero(2, 'barbaro', 'epico', fixedRng(0, 0), SIMULATION);
    expect(heroStats({ ...epico, hungry: true }, SIMULATION).attack).toBe(11); // 14 × 1,5 × 0,5 = 10,5
  });
});

describe('quem aparece', () => {
  it('cardápio com tags puxa as classes que gostam delas', () => {
    let inv = createInventory(SIMULATION.inventory);
    inv = addItem(inv, 'carne_cozida_fina', 'incomum', 1, SIMULATION.inventory).inventory;
    const tags = menuTags(inv, [{ recipeId: 'carne_cozida_fina', prices: {} }, null], SIMULATION);
    expect([...tags]).toEqual(['picante']);
    const w = Object.fromEntries(classWeights(tags, SIMULATION).map((x) => [x.value, x.weight]));
    const bonus = 1 + SIMULATION.heroes.tagWeightBonus;
    expect(w).toEqual({ barbaro: bonus, druida: 1, sacerdote: 1, paladino: bonus });
    // Sem estoque, a tag não conta.
    expect(
      menuTags(createInventory(SIMULATION.inventory), [{ recipeId: 'carne_cozida_fina', prices: {} }], SIMULATION).size,
    ).toBe(0);
  });

  it('a primeira chance da partida traz o Druida comum garantido, que espera até a noite', () => {
    const r = rollHeroArrival(createHeroes(HEROES), [], [null, null], 45, SIMULATION, fixedRng(0.99));
    expect(r.guaranteedDone).toBe(true);
    expect(r.visitors).toHaveLength(1);
    expect(r.visitors[0]).toMatchObject({
      status: 'waiting',
      timeLeft: 45,
      hero: { classId: 'druida', rarity: 'comum' },
    });
  });

  it('nome sorteado só entre os livres na equipe e nos visitantes; com todos em uso, repete', () => {
    const all = SIMULATION.heroNames.f;
    const named = (name: string, i: number) => ({ ...makeHero(i, 'barbaro', 'comum', fixedRng(0), SIMULATION), name });
    const arrive = (team: string[], visitors: string[]) => {
      const base: HeroesState = { ...createHeroes(HEROES), guaranteedDone: true, team: team.map(named) };
      const guests = visitors.map((n, i) => ({
        hero: named(n, 50 + i),
        status: 'waiting' as const,
        timeLeft: 9,
        price: 0,
        dishId: null,
        ticket: 0,
        overnight: false,
      }));
      const r = rollHeroArrival({ ...base, visitors: guests }, [], [], 40, SIMULATION, fixedRng(0.1, 0, 0, 0.7, 0));
      return r.visitors.at(-1)!.hero.name;
    };
    expect(arrive([], [])).toBe(all[0]);
    expect(arrive([all[0]!], [all[1]!])).toBe(all[2]);
    expect(arrive([...all], [])).toBe(all[0]);
  });

  it('depois, 50% de chance; classe e raridade sorteadas', () => {
    const done: HeroesState = { ...createHeroes(HEROES), guaranteedDone: true };
    expect(rollHeroArrival(done, [], [], 40, SIMULATION, fixedRng(0.5)).visitors).toHaveLength(0);
    // 0.1 aparece; 0 → primeira classe (Bárbaro); 0.99 → épico; gênero/nome.
    const r = rollHeroArrival(done, [], [], 40, SIMULATION, fixedRng(0.1, 0, 0.99, 0.7, 0));
    expect(r.visitors[0]).toMatchObject({
      timeLeft: HEROES.waitSeconds,
      hero: { classId: 'barbaro', rarity: 'epico', gender: 'f' },
    });
  });
});

describe('visita', () => {
  it('herói esperando come um prato do cardápio com a tag que gosta', () => {
    let inv = createInventory(SIMULATION.inventory);
    inv = addItem(inv, 'salada_frutas', 'comum', 1, SIMULATION.inventory).inventory;
    inv = addItem(inv, 'bife_temperado', 'comum', 1, SIMULATION.inventory).inventory;
    const heroes: HeroesState = {
      ...createHeroes(HEROES),
      visitors: [
        { hero: hero(), status: 'waiting', timeLeft: 10, price: 0, dishId: null, ticket: 0, overnight: false },
      ],
    };
    const menu = [
      { recipeId: 'salada_frutas' as const, prices: {} },
      { recipeId: 'bife_temperado' as const, prices: { comum: 9 } },
    ];
    const r = seatWaitingHeroes(heroes, inv, menu, SIMULATION, 7, 3);
    // Pegou o prato: entra na fila de atendimento com a próxima senha.
    expect(r.heroes.visitors[0]).toMatchObject({
      status: 'ordered',
      timeLeft: 3,
      ticket: 7,
      price: 9,
      dishId: 'bife_temperado',
    });
    expect(r.nextTicket).toBe(8);
    expect(countItem(r.inventory, 'bife_temperado')).toBe(0);
    expect(countItem(r.inventory, 'salada_frutas')).toBe(1);
  });

  it('no jogo: chega, come, paga, fica pronto; sem prato vai embora', () => {
    let s: GameState = { ...createInitialState(4), isPaused: false };
    s.inventory = addItem(s.inventory, 'bife_temperado', 'comum', 1, SIMULATION.inventory).inventory;
    s = act(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado' });
    s = act(s, { type: 'setMenuPrice', slotIndex: 0, rarity: 'comum', price: 12 }); // cliente quase nunca entra
    s.tavern = { ...s.tavern, nextCustomerIn: 1000 };
    s = step(s, 15, SIMULATION);
    expect(s.heroes.visitors[0]).toMatchObject({ status: 'ordered', hero: { classId: 'druida' } });
    s = step(s, 3, SIMULATION); // atendimento do taverneiro
    expect(s.heroes.visitors[0]?.status).toBe('eating');
    s = step(s, 5, SIMULATION);
    expect(s.heroes.visitors[0]?.status).toBe('ready');
    expect(s.resources.gold).toBe(20 + 12);

    // Próximo herói sem prato que goste: espera 20s e vai embora.
    s.heroes = {
      ...s.heroes,
      visitors: [
        {
          hero: hero({ id: 9, classId: 'sacerdote' }),
          status: 'waiting',
          timeLeft: 20,
          price: 0,
          dishId: null,
          ticket: 0,
          overnight: false,
        },
      ],
    };
    s.tavern = { ...s.tavern, nextCustomerIn: 1000 };
    s.heroes.nextHeroIn = 1000;
    s = step(s, 20, SIMULATION);
    expect(s.heroes.visitors).toEqual([]);
  });

  it('à noite os visitantes vão embora e não chega ninguém', () => {
    let s: GameState = { ...createInitialState(4), isPaused: false };
    s.heroes = {
      ...s.heroes,
      visitors: [
        { hero: hero(), status: 'ready', timeLeft: 0, price: 0, dishId: 'bife_temperado', ticket: 0, overnight: false },
      ],
    };
    // Próxima chance de herói cai já de noite (60 s): não pode chegar ninguém.
    s.heroes.nextHeroIn = 70;
    s = step(s, 61, SIMULATION);
    expect(s.clock.phase).toBe('night');
    expect(s.heroes.visitors).toEqual([]);
    s = step(s, 25, SIMULATION);
    expect(s.heroes.visitors).toEqual([]);
  });
});

describe('recrutamento', () => {
  const withReady = (h: Hero, gold = 100): GameState => {
    const s = createInitialState();
    s.resources.gold = gold;
    s.heroes = {
      ...s.heroes,
      visitors: [
        { hero: h, status: 'ready', timeLeft: 0, price: 0, dishId: 'bife_temperado', ticket: 0, overnight: false },
      ],
    };
    return s;
  };

  it('cobra a taxa da raridade e põe na equipe', () => {
    const s = act(withReady(hero({ rarity: 'raro' })), { type: 'recruitHero', heroId: 1 });
    expect(s.resources.gold).toBe(75);
    expect(s.heroes.team.map((h) => h.id)).toEqual([1]);
    expect(s.heroes.team[0]!.mealCredit).toBe(true);
    expect(s.stats.heroesRecruited).toBe(1);
  });

  it('recusa herói que ainda não comeu, sem ouro ou com equipe cheia', () => {
    const waiting = createInitialState();
    waiting.heroes = {
      ...waiting.heroes,
      visitors: [{ hero: hero(), status: 'eating', timeLeft: 2, price: 0, dishId: null, ticket: 0, overnight: false }],
    };
    expect(applyAction(waiting, { type: 'recruitHero', heroId: 1 }, SIMULATION).ok).toBe(false);
    const poor = applyAction(withReady(hero({ rarity: 'epico' }), 10), { type: 'recruitHero', heroId: 1 }, SIMULATION);
    expect(poor.ok === false && poor.error).toBe('insufficient-resources');
    const full = withReady(hero());
    full.heroes.team = [2, 3, 4, 5].map((id) => hero({ id }));
    const r = applyAction(full, { type: 'recruitHero', heroId: 1 }, SIMULATION);
    expect(r.ok === false && r.error).toBe('team-full');
  });

  it('dispensa herói da equipe', () => {
    const s = createInitialState();
    s.heroes.team = [hero({ id: 3 })];
    expect(act(s, { type: 'dismissHero', heroId: 3 }).heroes.team).toEqual([]);
  });

  it('reordena a equipe de Dia; a ordem define o tank mostrado na Equipe', () => {
    let s = createInitialState();
    s.heroes.team = [hero({ id: 1, classId: 'barbaro' }), hero({ id: 2, classId: 'paladino' }), hero({ id: 3 })];
    const tank = (x: GameState) => selectHeroes(x, SIMULATION).team.find((h) => h.isMainTank)?.id;
    expect(tank(s)).toBe(2);
    s = act(s, { type: 'moveHero', heroId: 3, direction: -1 });
    s = act(s, { type: 'moveHero', heroId: 3, direction: -1 });
    expect(s.heroes.team.map((h) => h.id)).toEqual([3, 1, 2]);
    expect(tank(s)).toBe(3); // Druida na frente do Paladino
    const view = selectHeroes(s, SIMULATION).team;
    expect(view[0]).toMatchObject({ canMoveUp: false, canMoveDown: true });
    expect(view[2]).toMatchObject({ canMoveUp: true, canMoveDown: false });

    const edge = applyAction(s, { type: 'moveHero', heroId: 3, direction: -1 }, SIMULATION);
    expect(edge.ok === false && edge.error).toBe('cannot-move');
    const night = applyAction(s, { type: 'skipToNight' }, SIMULATION).state;
    const r = applyAction(night, { type: 'moveHero', heroId: 1, direction: 1 }, SIMULATION);
    expect(r.ok === false && r.error).toBe('not-day');
    expect(selectHeroes(night, SIMULATION).team.every((h) => !h.canMoveUp && !h.canMoveDown)).toBe(true);
  });
});

describe('upkeep', () => {
  it('cada herói come 1 prato com sua tag e paga o ouro; sem isso fica com fome', () => {
    let inv = createInventory(SIMULATION.inventory);
    inv = addItem(inv, 'bife_temperado', 'comum', 1, SIMULATION.inventory).inventory;
    inv = addItem(inv, 'salada_frutas', 'incomum', 1, SIMULATION.inventory).inventory;
    inv = addItem(inv, 'salada_frutas', 'comum', 1, SIMULATION.inventory).inventory;
    const team = [
      hero({ id: 1, classId: 'druida' }),
      hero({ id: 2, classId: 'sacerdote', rarity: 'raro' }), // 5 de ouro
      hero({ id: 3, classId: 'druida' }), // sem Bife sobrando
      hero({ id: 4, classId: 'paladino' }), // nada picante/salgado
    ];
    const r = applyUpkeep(team, inv, 10, SIMULATION);
    expect(r.team.map((h) => h.hungry)).toEqual([false, false, true, true]);
    expect(r.gold).toBe(5);
    expect(countItem(r.inventory, 'bife_temperado')).toBe(0);
    expect(countItem(r.inventory, 'salada_frutas', 'comum')).toBe(0); // raridade mais baixa primeiro
    expect(countItem(r.inventory, 'salada_frutas', 'incomum')).toBe(1);
  });

  it('sem ouro para a manutenção, fica com fome e não gasta o prato', () => {
    let inv = createInventory(SIMULATION.inventory);
    inv = addItem(inv, 'salada_frutas', 'comum', 1, SIMULATION.inventory).inventory;
    const r = applyUpkeep([hero({ classId: 'sacerdote', rarity: 'epico' })], inv, 3, SIMULATION);
    expect(r.team[0]!.hungry).toBe(true);
    expect(r.gold).toBe(3);
    expect(countItem(r.inventory, 'salada_frutas')).toBe(1);
  });

  it('recém-recrutado tem a 1ª noite paga pela refeição da visita; depois, regra normal', () => {
    let s: GameState = { ...createInitialState(4), isPaused: false };
    s.resources.gold = 100;
    const visitor = hero({ classId: 'barbaro', rarity: 'raro' }); // gosta de picante, 5 de ouro
    s.heroes = {
      ...s.heroes,
      visitors: [
        {
          hero: visitor,
          status: 'ready',
          timeLeft: 0,
          price: 0,
          dishId: 'carne_cozida_fina',
          ticket: 0,
          overnight: false,
        },
      ],
    };
    s = act(s, { type: 'recruitHero', heroId: 1 });
    const gold = s.resources.gold;
    s = act(s, { type: 'skipToNight' }); // sem prato picante no estoque
    expect(s.heroes.team[0]).toMatchObject({ hungry: false, mealCredit: false });
    expect(s.resources.gold).toBe(gold); // não pagou a manutenção
    s = step(s, 30, SIMULATION);
    s = act(s, { type: 'skipToNight' }); // 2ª noite, ainda sem prato
    expect(s.heroes.team[0]!.hungry).toBe(true);
  });

  it('acontece na virada para a noite (também ao pular) e a fome passa no dia seguinte', () => {
    let s: GameState = { ...createInitialState(4), isPaused: false };
    s.heroes.team = [hero({ classId: 'paladino' })];
    s = act(s, { type: 'skipToNight' });
    expect(s.heroes.team[0]!.hungry).toBe(true);
    // A Noite acaba quando a onda cai (ou no teto de 45s).
    for (let t = 0; s.clock.phase === 'night' && t < 45; t += 0.1) s = step(s, 0.1, SIMULATION);
    expect(s.clock.phase).toBe('day');
    expect(s.heroes.team[0]!.hungry).toBe(false);
    expect(s.heroes.nextHeroIn).toBeGreaterThan(HEROES.firstArrivalSeconds - 0.1 - 1e-9);
    expect(s.heroes.nextHeroIn).toBeLessThanOrEqual(HEROES.firstArrivalSeconds);
  });

  it('os dados das classes batem com a spec', () => {
    expect(HERO_CLASSES.barbaro.likes).toEqual(['picante']);
    expect(HERO_CLASSES.druida.likes).toEqual(['terroso']);
    expect(HERO_CLASSES.sacerdote.likes).toEqual(['doce']);
    expect(HERO_CLASSES.paladino.likes).toEqual(['picante', 'salgado']);
    expect(HEROES.teamLimit).toBe(4);
  });
});

import { describe, expect, it } from 'vitest';
import { HEROES } from '../data/balance';
import { SIMULATION } from '../data/simulation';
import { applyAction } from './actions';
import { makeHero, resolveHeroEvent, type HeroVisitor } from './heroes';
import { addItem } from './inventory';
import { step } from './loop';
import { selectHeroes } from './selectors';
import { createInitialState, type GameState } from './state';
import { fixedRng } from './test-utils';

const act = (s: GameState, a: Parameters<typeof applyAction>[1]) => {
  const r = applyAction(s, a, SIMULATION);
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

const guest = (over: Partial<HeroVisitor> = {}): HeroVisitor => ({
  hero: makeHero(9, 'druida', 'comum', fixedRng(0), SIMULATION),
  status: 'waiting',
  timeLeft: HEROES.waitSeconds,
  price: 0,
  dishId: null,
  ticket: 0,
  overnight: true,
  ...over,
});

/** Dia 1 aos 55s, sem clientes nem novas chances de herói, com Bife Temperado no cardápio. */
function lateDay(dishes = 1): GameState {
  let s: GameState = { ...createInitialState(4), isPaused: false };
  if (dishes > 0) {
    s.inventory = addItem(s.inventory, 'bife_temperado', 'comum', dishes, SIMULATION.inventory).inventory;
    s = act(s, { type: 'setMenuSlot', slotIndex: 0, recipeId: 'bife_temperado' });
  }
  s.heroes = { ...s.heroes, guaranteedDone: true, nextHeroIn: 1000 };
  s.tavern = { ...s.tavern, nextCustomerIn: 1000 };
  return step(s, 55, SIMULATION);
}

/** Derrota a onda da noite na hora: o Dia começa no próximo passo. */
function endNight(s: GameState): GameState {
  const combat = s.defense.combat!;
  return step({ ...s, defense: { ...s.defense, combat: { ...combat, enemies: [], pending: [] } } }, 0.01, SIMULATION);
}

describe('herói que chega tarde pernoita', () => {
  it('chega sem tempo de ser atendido e comer antes da noite (menos de 3s + 5s)', () => {
    const base = createInitialState(4);
    base.heroes = { ...base.heroes, guaranteedDone: true };
    const at = (phaseRemaining: number) =>
      resolveHeroEvent({ ...base, clock: { ...base.clock, phaseRemaining } }, 'arrival', SIMULATION, fixedRng(0)).heroes
        .visitors[0]!;
    expect(at(5).overnight).toBe(true);
    expect(at(7.9).overnight).toBe(true);
    expect(at(8).overnight).toBe(false);
    expect(at(25).overnight).toBe(false);
  });

  it('a espera e o pernoite não dependem do tamanho do passo', () => {
    const run = (dt: number) => {
      let s: GameState = { ...createInitialState(4), isPaused: false };
      s.heroes = { ...s.heroes, guaranteedDone: true, nextHeroIn: 55 };
      s.tavern = { ...s.tavern, nextCustomerIn: 1000 };
      const config = { ...SIMULATION, heroes: { ...SIMULATION.heroes, arrivalChance: 1 } };
      for (let i = 0; i < Math.round(58 / dt); i++) s = step(s, dt, config);
      return s;
    };
    const small = run(0.1).heroes.visitors[0]!;
    const big = run(58).heroes.visitors[0]!;
    // Chegou aos 55s: faltam 5s para a noite, então pernoita.
    expect(small.overnight).toBe(true);
    expect(big.overnight).toBe(true);
    expect(big.timeLeft).toBeCloseTo(small.timeLeft, 3);
  });

  it('come de noite e paga, mas só pode ser recrutado de Dia', () => {
    let s = lateDay();
    s.heroes = { ...s.heroes, visitors: [guest()] };
    s = step(s, 5, SIMULATION);
    expect(s.clock.phase).toBe('night');
    expect(s.heroes.visitors).toHaveLength(1);
    const gold = s.resources.gold;
    s = step(s, 5, SIMULATION);
    expect(s.heroes.visitors[0]?.status).toBe('ready');
    expect(s.resources.gold).toBeGreaterThan(gold);

    const r = applyAction(s, { type: 'recruitHero', heroId: 9 }, SIMULATION);
    expect(r.ok === false && r.error).toBe('not-day');
    const view = selectHeroes(s, SIMULATION).visitors[0]!;
    expect(view).toMatchObject({ overnight: true, canRecruit: false });
  });

  it('ao amanhecer volta a esperar um prato e precisa comer de novo', () => {
    let s = lateDay(2);
    s.heroes = { ...s.heroes, visitors: [guest()] };
    s = step(s, 10, SIMULATION);
    expect(s.heroes.visitors[0]?.status).toBe('ready');
    s = endNight(s);
    expect(s.clock.phase).toBe('day');
    // Com prato no cardápio, já pega um de novo no amanhecer.
    expect(s.heroes.visitors[0]).toMatchObject({ status: 'ordered', overnight: false });
    expect(applyAction(s, { type: 'recruitHero', heroId: 9 }, SIMULATION).ok).toBe(false);

    s.tavern = { ...s.tavern, nextCustomerIn: 1000 };
    s.heroes = { ...s.heroes, nextHeroIn: 1000 };
    s = step(s, 8, SIMULATION);
    expect(s.heroes.visitors[0]?.status).toBe('ready');
    s.resources.gold = 100;
    expect(act(s, { type: 'recruitHero', heroId: 9 }).heroes.team.map((h) => h.id)).toEqual([9]);
  });

  it('de noite, sem prato que goste, não vai embora', () => {
    let s = lateDay(0);
    s.heroes = { ...s.heroes, visitors: [guest({ timeLeft: 10 })] };
    s = step(s, 5, SIMULATION);
    expect(s.clock.phase).toBe('night');
    s = step(s, 30, SIMULATION);
    expect(s.heroes.visitors[0]).toMatchObject({ status: 'waiting', timeLeft: 5 });
  });

  it('se a noite acaba enquanto come, paga ao amanhecer e volta a esperar', () => {
    let s = lateDay();
    s.heroes = { ...s.heroes, visitors: [guest()] };
    s = step(s, 6, SIMULATION);
    expect(s.heroes.visitors[0]?.status).toBe('eating');
    const gold = s.resources.gold;
    s = endNight(s);
    expect(s.resources.gold).toBeGreaterThan(gold);
    expect(s.heroes.visitors[0]).toMatchObject({ status: 'waiting', dishId: null, overnight: false });
    expect(s.heroes.visitors[0]!.timeLeft).toBeCloseTo(HEROES.waitSeconds, 1);
  });

  it.each(['ordered', 'eating'] as const)('quem já recebeu o prato (%s) pernoita, termina e paga', (status) => {
    let s = lateDay(0);
    const dish = { status, price: 10, dishId: 'bife_temperado', ticket: 1 } as const;
    // timeLeft maior que o resto do Dia, para a noite chegar no meio.
    s.heroes = { ...s.heroes, visitors: [guest({ ...dish, timeLeft: 6, overnight: false })] };
    s = step(s, 5, SIMULATION);
    expect(s.clock.phase).toBe('night');
    expect(s.heroes.visitors[0]).toMatchObject({ status, overnight: true });
    const gold = s.resources.gold;
    s = step(s, 8, SIMULATION);
    expect(s.heroes.visitors[0]?.status).toBe('ready');
    // A noite pode danificar um pouco a taverna: recebe quase os 10g do prato.
    expect(Math.round(s.resources.gold)).toBe(gold + 10);
  });

  it('quem não chegou tarde vai embora quando a noite começa', () => {
    let s = lateDay();
    s.heroes = {
      ...s.heroes,
      visitors: [guest({ overnight: false, hero: makeHero(8, 'barbaro', 'comum', fixedRng(0), SIMULATION) })],
    };
    s = step(s, 5, SIMULATION);
    expect(s.heroes.visitors).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/balance';
import type { HeroClassId } from '../data/heroes';
import type { RarityId } from '../data/rarities';
import { applyAction } from './actions';
import {
  enemyStats,
  mitigate,
  nextCombatEvent,
  resolveCombatEvent,
  rollWave,
  startCombat,
  type Combatant,
  type WaveEntry,
} from './combat';
import { makeHero } from './heroes';
import { addItem } from './inventory';
import { step } from './loop';
import { deserialize, serialize } from './save';
import { createInitialState, type GameState } from './state';
import { fixedRng } from './test-utils';

const C = SIMULATION.combat;

/** Estado de Dia, despausado, com a equipe dada (alimentada) e a onda dada. */
function setup(team: [HeroClassId, RarityId][], wave: WaveEntry[]): GameState {
  const s = { ...createInitialState(7), isPaused: false };
  s.heroes.guaranteedDone = true;
  s.heroes.team = team.map(([c, r], i) => makeHero(i + 1, c, r, fixedRng(0.1), SIMULATION));
  s.defense.nextWave = wave;
  // Pratos para o upkeep de todas as classes.
  for (const [d, r] of [
    ['bife_temperado', 'comum'],
    ['salada_frutas', 'comum'],
    ['carne_cozida_fina', 'incomum'],
  ] as const) {
    s.inventory = addItem(s.inventory, d, r, 4, SIMULATION.inventory).inventory;
  }
  return s;
}

const night = (s: GameState) => applyAction(s, { type: 'skipToNight' }, SIMULATION).state;
const run = (s: GameState, seconds: number, dt = 0.1) => {
  for (let t = 0; t < seconds - 1e-9; t += dt) s = step(s, dt, SIMULATION);
  return s;
};
const skeletons = (n: number): WaveEntry[] => Array.from({ length: n }, () => ({ enemyId: 'esqueleto', rarity: 'comum' }));

/** Unidade avulsa para montar combates à mão. */
const unit = (over: Partial<Combatant>): Combatant => ({
  uid: 1,
  side: 'enemy',
  heroId: null,
  classId: null,
  enemyId: 'esqueleto',
  name: 'Esqueleto',
  rarity: 'comum',
  maxHp: 24,
  hp: 24,
  attack: 5,
  defense: 2,
  speed: 1,
  bar: 0,
  charge: 0,
  shield: 0,
  form: null,
  summoned: false,
  ...over,
});

describe('ondas', () => {
  it('Noite 1 = 2 Esqueletos, sem gastar RNG', () => {
    const rng = () => {
      throw new Error('não deveria sortear');
    };
    expect(rollWave(1, SIMULATION, rng)).toEqual(skeletons(2));
  });

  it('o orçamento cresce por noite e o Lich vem no fim das noites de chefe', () => {
    const wave = rollWave(5, SIMULATION, fixedRng(0.5, 0.1, 0.9));
    const cost = wave.reduce((n, w) => n + SIMULATION.enemies[w.enemyId].cost, 0);
    expect(cost).toBe(C.waveBudget.base + C.waveBudget.perNight * 5);
    expect(wave.at(-1)).toEqual({ enemyId: 'lich', rarity: 'epico' });
    expect(rollWave(4, SIMULATION, fixedRng(0.5)).some((w) => w.enemyId === 'lich')).toBe(false);
  });

  it('Necromante vira raro a partir da noite 6 e os stats escalam por noite', () => {
    const wave = rollWave(6, SIMULATION, fixedRng(0.99));
    expect(wave.find((w) => w.enemyId === 'necromante')?.rarity).toBe('raro');
    const n1 = enemyStats('esqueleto', 'comum', 1, SIMULATION);
    const n6 = enemyStats('esqueleto', 'comum', 6, SIMULATION);
    expect(n1).toEqual(SIMULATION.enemies.esqueleto.base);
    expect(n6.hp).toBe(Math.round(24 * (1 + C.scalingPerNight * 5)));
    expect(n6.defense).toBe(n1.defense);
  });
});

describe('dano', () => {
  it('dano = ataque × 30/(30 + defesa), mínimo 1', () => {
    expect(mitigate(10, 0, 30)).toBe(10);
    expect(mitigate(10, 30, 30)).toBe(5);
    expect(mitigate(1, 100, 30)).toBe(1);
  });

  it('golpe em herói vaza 30/(30 + defesa) do dano para a taverna', () => {
    let s = startCombat({ ...setup([['paladino', 'comum']], []), clock: { phase: 'night', phaseRemaining: 30, dayNumber: 1 } }, SIMULATION);
    const c = s.defense.combat!;
    s = { ...s, defense: { ...s.defense, combat: { ...c, enemies: [unit({ uid: 9, attack: 20, bar: 1 })] } } };
    const pal = s.defense.combat!.heroes[0]!;
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    const dmg = mitigate(20, pal.defense, 30);
    expect(s.defense.combat!.heroes[0]!.hp).toBe(pal.hp - dmg);
    expect(s.defense.tavernHp).toBeCloseTo(C.tavernMaxHp - (dmg * 30) / (30 + pal.defense));
  });

  it('sem heróis de pé, o golpe acerta a taverna em cheio', () => {
    let s = night(setup([], skeletons(1)));
    s = run(s, C.firstSpawnSeconds + C.actionSeconds + 0.05);
    expect(s.defense.tavernHp).toBe(C.tavernMaxHp - SIMULATION.enemies.esqueleto.base.attack);
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'tavern', actor: 'Esqueleto', amount: 5 });
  });
});

describe('noite completa', () => {
  it('o Druída vence a Noite 1: ouro, relatório, receita nova e próxima onda', () => {
    let s = night(setup([['druida', 'comum']], skeletons(2)));
    expect(s.defense.combat!.heroes[0]!.form).toBe('urso');
    const gold = s.resources.gold;
    s = run(s, 30.5);
    expect(s.clock.phase).toBe('day');
    expect(s.defense.combat).toBeNull();
    const r = s.defense.lastReport!;
    expect(r).toMatchObject({ night: 1, won: true, kills: 2, fallen: [], unlocked: ['salada_frutas'] });
    expect(r.gold).toBe(2 * SIMULATION.enemies.esqueleto.gold + C.victoryGold.base + C.victoryGold.perNight);
    expect(s.resources.gold).toBe(gold + r.gold);
    expect(s.stats).toMatchObject({ totalGold: r.gold, enemiesDefeated: 2 });
    expect(s.defense.tavernHp).toBeCloseTo(C.tavernMaxHp - r.tavernDamage);
    expect(r.tavernDamage).toBeGreaterThan(0);
    expect(s.defense.nightsSurvived).toBe(1);
    expect(s.knownRecipes).toContain('salada_frutas');
    expect(s.defense.nextWave.length).toBeGreaterThan(0);
  });

  it('o resultado não depende do tamanho do passo', () => {
    const a = run(night(setup([['barbaro', 'comum'], ['sacerdote', 'comum']], skeletons(4))), 20, 0.1);
    const b = run(night(setup([['barbaro', 'comum'], ['sacerdote', 'comum']], skeletons(4))), 20, 1);
    // Mesmos eventos e resultados (só ruído de ponto flutuante nas barras).
    const pick = (s: GameState) => ({
      log: s.defense.combat!.log,
      kills: s.defense.combat!.kills,
      hp: [...s.defense.combat!.heroes, ...s.defense.combat!.enemies].map((u) => u.hp),
      tavern: Math.round(s.defense.tavernHp * 1e6),
    });
    expect(pick(b)).toEqual(pick(a));
  });

  it('herói caído fica caído, não luta, não paga upkeep e é revivido com ouro de Dia', () => {
    let s = night(setup([['sacerdote', 'comum']], Array.from({ length: 3 }, () => ({ enemyId: 'lich' as const, rarity: 'epico' as const }))));
    s = run(s, 30.5);
    expect(s.defense.lastReport).toMatchObject({ won: false, fallen: [s.heroes.team[0]!.name] });
    expect(s.heroes.team[0]!.dead).toBe(true);
    const cost = SIMULATION.heroRarities.comum.reviveCost;

    const poor = applyAction({ ...s, resources: { gold: cost - 1 } }, { type: 'reviveHero', heroId: 1 }, SIMULATION);
    expect(poor.ok === false && poor.error).toBe('insufficient-resources');

    // Caído entra na noite seguinte sem lutar e sem comer.
    const dishes = s.inventory;
    const n2 = night({ ...s, defense: { ...s.defense, nextWave: [] } });
    expect(n2.defense.combat!.heroes).toEqual([]);
    expect(n2.inventory).toEqual(dishes);

    const r = applyAction({ ...s, resources: { gold: cost } }, { type: 'reviveHero', heroId: 1 }, SIMULATION);
    expect(r.ok).toBe(true);
    expect(r.state.heroes.team[0]!.dead).toBe(false);
    expect(r.state.resources.gold).toBe(0);
    const again = applyAction(r.state, { type: 'reviveHero', heroId: 1 }, SIMULATION);
    expect(again.ok === false && again.error).toBe('hero-not-dead');
  });

  it('taverna em 0 = derrota: o jogo para e só o reinício funciona', () => {
    let s = night(setup([], skeletons(3)));
    s = { ...s, defense: { ...s.defense, tavernHp: 6 } };
    s = run(s, 10);
    expect(s.defense.defeated).toBe(true);
    expect(s.defense.tavernHp).toBe(0);
    expect(step(s, 5, SIMULATION)).toBe(s);
    const buy = applyAction(s, { type: 'buyGenerator', generatorId: 'hunter' }, SIMULATION);
    expect(buy.ok === false && buy.error).toBe('defeated');
    const reset = applyAction(s, { type: 'hardReset' }, SIMULATION);
    expect(reset.ok && reset.state.defense.defeated).toBe(false);
  });
});

describe('habilidades', () => {
  /** Noite 1 com inimigos já em campo, prontos para o teste. */
  function arena(team: [HeroClassId, RarityId][], enemies: Combatant[]): GameState {
    const s = startCombat({ ...setup(team, []), clock: { phase: 'night', phaseRemaining: 30, dayNumber: 1 } }, SIMULATION);
    return { ...s, defense: { ...s.defense, combat: { ...s.defense.combat!, enemies } } };
  }
  const withHero = (s: GameState, i: number, over: Partial<Combatant>) => {
    const c = s.defense.combat!;
    const heroes = c.heroes.map((h, j) => (j === i ? { ...h, ...over } : h));
    return { ...s, defense: { ...s.defense, combat: { ...c, heroes } } };
  };

  it('Bárbaro: a 4ª ação é o Golpe Brutal (2,5× ataque)', () => {
    let s = arena([['barbaro', 'comum']], [unit({ uid: 9, maxHp: 500, hp: 500, speed: 0.001 })]);
    s = withHero(s, 0, { bar: 1, charge: 3 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.9));
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'special', ability: 'Golpe Brutal', amount: mitigate(14 * 2.5, 2, 30) });
    expect(s.defense.combat!.heroes[0]!.charge).toBe(0);
  });

  it('Paladino: Escudo Sagrado protege todos e os inimigos miram nele', () => {
    let s = arena([['barbaro', 'comum'], ['paladino', 'comum']], [unit({ uid: 9, speed: 0.001 })]);
    s = withHero(s, 1, { bar: 1, charge: 3 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.9));
    const amount = Math.round(130 * 0.2);
    expect(s.defense.combat!.heroes.map((h) => h.shield)).toEqual([amount, amount]);
    const c = s.defense.combat!;
    s = { ...s, defense: { ...s.defense, combat: { ...c, enemies: [{ ...c.enemies[0]!, bar: 1 }] } } };
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.9));
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'hit', target: c.heroes[1]!.name });
    expect(s.defense.combat!.heroes[1]!.hp).toBe(130);
  });

  it('Sacerdote: revive o aliado caído; sem caído, cura quem está ferido', () => {
    let s = arena([['barbaro', 'comum'], ['sacerdote', 'comum']], [unit({ uid: 9, speed: 0.001 })]);
    s = withHero(s, 0, { hp: 0 });
    s = withHero(s, 1, { bar: 1, charge: 2 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.9));
    expect(s.defense.combat!.heroes[0]!.hp).toBe(Math.round(90 * 0.35));
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'revive', ability: 'Luz Restauradora' });
    s = withHero(s, 1, { bar: 1, charge: 2 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.9));
    expect(s.defense.combat!.heroes[0]!.hp).toBe(Math.round(90 * 0.35) + Math.round(90 * 0.3));
  });

  it('Druída: Tigre com outro tanque de pé, Urso sozinho ou com pouca vida', () => {
    let s = arena([['paladino', 'comum'], ['druida', 'comum']], [unit({ uid: 9, maxHp: 500, hp: 500, speed: 0.001 })]);
    expect(s.defense.combat!.heroes[1]!.form).toBe('tigre');
    s = withHero(s, 1, { bar: 1, hp: 30 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.9));
    expect(s.defense.combat!.heroes[1]!.form).toBe('urso');
    expect(s.defense.combat!.log.some((e) => e.kind === 'form' && e.ability === 'Urso')).toBe(true);
  });

  it('Necromante invoca Esqueletos; inimigo invocado não dá ouro', () => {
    let s = arena([['paladino', 'comum']], [unit({ uid: 9, enemyId: 'necromante', name: 'Necromante', rarity: 'incomum', bar: 1, charge: 2 })]);
    s = withHero(s, 0, { speed: 0.001 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.9));
    const c = s.defense.combat!;
    expect(c.enemies.map((e) => [e.enemyId, e.summoned])).toEqual([
      ['necromante', false],
      ['esqueleto', true],
    ]);
    expect(nextCombatEvent(c, SIMULATION)).not.toBeNull();
  });
});

describe('save', () => {
  it('salva e carrega no meio do combate', () => {
    let s = night(setup([['druida', 'comum'], ['paladino', 'comum']], skeletons(3)));
    s = run(s, 6);
    expect(s.defense.combat!.enemies.length + s.defense.combat!.log.length).toBeGreaterThan(0);
    const r = deserialize(serialize(s, 1));
    expect(r.ok && r.save.state).toEqual(s);
  });
});

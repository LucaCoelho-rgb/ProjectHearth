import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import type { HeroClassId } from '../data/heroes';
import { makeEnemy, resolveCombatEvent, startCombat, villainTalentsAt, type Combatant } from './combat';
import { healHero } from './combat/hits';
import { legionBonus } from './combat/villain';
import { makeHero } from './heroes';
import { createInitialState, type GameState } from './state';
import { fixedRng } from './test-utils';

const noTalents = {
  ...SIMULATION,
  combat: { ...SIMULATION.combat, villainTalents: { nights: [], bossFromNight: 999 } },
};

/** Noite em andamento com a equipe dada e os inimigos dados (montados à mão). */
function fight(team: HeroClassId[], enemies: Combatant[]): GameState {
  const s0 = { ...createInitialState(7), isPaused: false };
  s0.heroes.guaranteedDone = true;
  s0.heroes.team = team.map((c, i) => makeHero(i + 1, c, 'comum', fixedRng(0.1), SIMULATION));
  const s = startCombat({ ...s0, clock: { phase: 'night', phaseRemaining: 30, dayNumber: 40 } }, SIMULATION);
  return { ...s, defense: { ...s.defense, combat: { ...s.defense.combat!, night: 50, pending: [], enemies } } };
}

/** Inimigo da noite 50 (com todos os talentos), já pronto para agir. */
const enemy = (id: Combatant['enemyId'] & string, over: Partial<Combatant> = {}): Combatant => ({
  ...makeEnemy(9, { enemyId: id, rarity: 'comum' }, 50, false, noTalents, fixedRng(0.9, 0, 0.9, 0, 0.9, 0, 0.99)),
  talents: villainTalentsAt(id, 50, SIMULATION),
  ...over,
});

describe('talentos de vilão', () => {
  it('liberam nas noites 15/30/45; o Lich, por aparição a partir da 15', () => {
    expect(villainTalentsAt('esqueleto', 14, SIMULATION)).toEqual([]);
    expect(villainTalentsAt('esqueleto', 15, SIMULATION)).toEqual(['ossos_afiados']);
    expect(villainTalentsAt('zumbi', 30, SIMULATION)).toHaveLength(2);
    expect(villainTalentsAt('necromante', 80, SIMULATION)).toHaveLength(3);
    expect(villainTalentsAt('lich', 12, SIMULATION)).toEqual([]);
    expect(villainTalentsAt('lich', 17, SIMULATION)).toEqual(['filacteria']);
    expect(villainTalentsAt('lich', 27, SIMULATION)).toHaveLength(3);
  });

  it('talento de stat multiplica o valor final (Ossos Afiados +20% ATQ)', () => {
    const w = { enemyId: 'esqueleto', rarity: 'comum' } as const;
    const rng = () => fixedRng(0.9, 0, 0.9, 0, 0.9, 0, 0.99, 0.99, 0.99);
    const withT = makeEnemy(1, w, 90, false, SIMULATION, rng());
    const without = makeEnemy(1, w, 90, false, noTalents, rng());
    expect(withT.talents).toHaveLength(3);
    expect(withT.attack / without.attack).toBeCloseTo(1.2, 1);
    expect(withT.maxHp).toBe(without.maxHp);
  });

  it('Remontar: com sorte, o Esqueleto volta uma vez com 30% do HP', () => {
    const sk = enemy('esqueleto', { hp: 1 });
    let s = fight(['barbaro'], [sk]);
    s = {
      ...s,
      defense: {
        ...s.defense,
        combat: { ...s.defense.combat!, heroes: s.defense.combat!.heroes.map((h) => ({ ...h, bar: 1, attack: 999 })) },
      },
    };
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.1));
    const back = s.defense.combat!.enemies[0]!;
    expect(back.hp).toBe(Math.round(back.maxHp * 0.3));
    expect(back.undyingUsed).toBe(true);
    expect(s.defense.combat!.log.at(-1)!.kind).toBe('rise');
    s = {
      ...s,
      defense: {
        ...s.defense,
        combat: { ...s.defense.combat!, heroes: s.defense.combat!.heroes.map((h) => ({ ...h, bar: 1 })) },
      },
    };
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.1));
    expect(s.defense.combat!.enemies).toHaveLength(0);
  });

  it('Mordida Infecta corta 30% da cura do herói atingido', () => {
    const z = enemy('zumbi', { bar: 1, charge: 0 });
    let s = fight(['paladino'], [z]);
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    const pal = s.defense.combat!.heroes[0]!;
    expect(pal.healCut).toEqual({ reduction: 0.3, left: 5 });
    const hurt = { ...pal, hp: 1 };
    expect(healHero(hurt, 10)).toBeCloseTo(7);
  });

  it('Legião: +5% de ATQ por outro Esqueleto vivo (invocados contam), até +25%', () => {
    const me = enemy('esqueleto', { uid: 1 });
    const others = (n: number) =>
      Array.from({ length: n }, (_, i) => enemy('esqueleto', { uid: 10 + i, summoned: i % 2 === 0 }));
    expect(legionBonus(me, [me, ...others(3)], SIMULATION)).toBeCloseTo(0.15);
    expect(legionBonus(me, [me, ...others(7)], SIMULATION)).toBeCloseTo(0.25);
    expect(legionBonus(me, [me, enemy('esqueleto', { uid: 2, hp: 0 }), enemy('zumbi', { uid: 3 })], SIMULATION)).toBe(
      0,
    );
  });

  it('Necromante: invoca a cada 2 ações, 1 em cada 3 é Zumbi e os invocados vêm +30%', () => {
    const nec = enemy('necromante', { bar: 1, charge: 1, summons: 2 });
    let s = fight(['paladino'], [nec]);
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.9, 0, 0.9, 0, 0.9, 0));
    const [, summon] = s.defense.combat!.enemies;
    expect(summon!.enemyId).toBe('zumbi');
    expect(summon!.summoned).toBe(true);
    const plain = makeEnemy(
      1,
      { enemyId: 'zumbi', rarity: summon!.rarity },
      50,
      true,
      SIMULATION,
      fixedRng(0.9, 0, 0.9, 0, 0.9, 0),
    );
    expect(summon!.maxHp).toBe(Math.round(plain.maxHp * 1.3));
    expect(summon!.talents).toHaveLength(3);
  });

  it('Horda cura o Zumbi ao Provocar; Definhar tira ATQ dos heróis na Nova Sombria', () => {
    const z = enemy('zumbi', { bar: 1, charge: 3, hp: 10 });
    let s = resolveCombatEvent(fight(['paladino'], [z]), SIMULATION, fixedRng(0.5));
    const healed = s.defense.combat!.enemies[0]!;
    expect(healed.hp).toBeCloseTo(10 + healed.maxHp * 0.1);
    const lich = enemy('lich', { bar: 1, charge: 3 });
    s = resolveCombatEvent(fight(['paladino', 'barbaro'], [lich]), SIMULATION, fixedRng(0.5));
    for (const h of s.defense.combat!.heroes) expect(h.weaken).toEqual({ reduction: 0.2, left: 6 });
    expect(s.defense.combat!.log.at(-1)!.kind).toBe('curse');
  });
});

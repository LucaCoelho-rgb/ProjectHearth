import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import type { HeroClassId } from '../data/heroes';
import { bossAt } from './combat/wave';
import {
  dawnHits,
  enemyStats,
  makeEnemy,
  mitigate,
  resolveCombatEvent,
  rollWave,
  startCombat,
  villainTalentsAt,
  type Combatant,
} from './combat';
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
    // A Abominação estreia na 22 e alterna com o Lich: Lich nas 17/27/37, Abominação evolui nas 32/42/52.
    expect(villainTalentsAt('lich', 22, SIMULATION)).toHaveLength(1);
    expect(villainTalentsAt('lich', 27, SIMULATION)).toHaveLength(2);
    expect(villainTalentsAt('lich', 37, SIMULATION)).toHaveLength(3);
    expect(villainTalentsAt('abominacao', 22, SIMULATION)).toEqual([]);
    expect(villainTalentsAt('abominacao', 32, SIMULATION)).toEqual(['carne_inchada']);
    expect(villainTalentsAt('abominacao', 52, SIMULATION)).toHaveLength(3);
    expect(villainTalentsAt('cavaleiro', 20, SIMULATION)).toEqual([]);
    expect(villainTalentsAt('cavaleiro', 30, SIMULATION)).toEqual(['armadura_maldita']);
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

/** Heróis da noite com mudanças (ex.: barra cheia para agir agora). */
const heroes = (s: GameState, over: (h: Combatant, i: number) => Partial<Combatant>): GameState => {
  const c = s.defense.combat!;
  return {
    ...s,
    defense: { ...s.defense, combat: { ...c, heroes: c.heroes.map((h, i) => ({ ...h, ...over(h, i) })) } },
  };
};

describe('inimigos novos', () => {
  it('um chefe por noite: Lich até a 17, depois Abominação e Lich se revezam', () => {
    expect([17, 22, 27, 32, 37].map((n) => bossAt(n, SIMULATION)?.id)).toEqual([
      'lich',
      'abominacao',
      'lich',
      'abominacao',
      'lich',
    ]);
    expect(bossAt(23, SIMULATION)).toBeNull();
    const wave = rollWave(22, SIMULATION, fixedRng(0.3));
    expect(wave.filter((w) => SIMULATION.enemies[w.enemyId].boss).map((w) => w.enemyId)).toEqual(['abominacao']);
  });

  it('Carniçal ignora 50% da DEF (75% com Dilacerar)', () => {
    const hit = (talents: string[]) => {
      const car = enemy('carnical', { bar: 1, talents, attack: 40 });
      const s0 = fight(['paladino'], [car]);
      const pal = s0.defense.combat!.heroes[0]!;
      const s = resolveCombatEvent(s0, SIMULATION, fixedRng(0.5));
      return { taken: pal.hp - s.defense.combat!.heroes[0]!.hp, def: pal.defense };
    };
    const base = hit([]);
    expect(base.taken).toBe(mitigate(40, base.def * 0.5, 30, 0.1));
    const torn = hit(['dilacerar']);
    expect(torn.taken).toBe(mitigate(40, torn.def * 0.25, 30, 0.1));
  });

  it('Espectro ignora a provocação e ataca o herói com menos vida', () => {
    const spec = enemy('espectro', { bar: 1 });
    let s = heroes(fight(['paladino', 'sacerdote'], [spec]), (h, i) => (i === 1 ? { hp: h.maxHp / 2 } : {}));
    const priest = s.defense.combat!.heroes[1]!;
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.heroes[1]!.hp).toBeLessThan(priest.hp);
    expect(s.defense.combat!.heroes[0]!.hp).toBe(s.defense.combat!.heroes[0]!.maxHp);
  });

  it('Intangível evita o golpe; Lamento tira ATQ dos heróis quando o Espectro cai', () => {
    const spec = enemy('espectro', { hp: 1 });
    const s0 = heroes(fight(['barbaro'], [spec]), () => ({ bar: 1, attack: 999 }));
    const dodged = resolveCombatEvent(s0, SIMULATION, fixedRng(0.1));
    expect(dodged.defense.combat!.enemies[0]!.hp).toBe(1);
    expect(dodged.defense.combat!.log.at(-1)!.kind).toBe('dodge');
    const killed = resolveCombatEvent(s0, SIMULATION, fixedRng(0.9));
    expect(killed.defense.combat!.enemies).toHaveLength(0);
    expect(killed.defense.combat!.heroes[0]!.weaken).toEqual({ reduction: 0.15, left: 5 });
  });

  it('a perda de ATQ mais forte vale: Lamento não apaga Definhar, mas Definhar substitui Lamento', () => {
    const under = (weaken: Combatant['weaken'], foe: Combatant, hero: Partial<Combatant> = {}) => {
      const s = heroes(fight(['barbaro'], [foe]), () => ({ weaken, ...hero }));
      return resolveCombatEvent(s, SIMULATION, fixedRng(0.9)).defense.combat!.heroes[0]!.weaken;
    };
    const definhar = { reduction: 0.2, left: 3 };
    const espectro = enemy('espectro', { hp: 1 });
    const strike = { bar: 1, attack: 999 };
    expect(under(definhar, espectro, strike)).toEqual(definhar);
    // A mesma maldição de novo renova o prazo.
    expect(under({ reduction: 0.15, left: 1 }, espectro, strike)).toEqual({ reduction: 0.15, left: 5 });
    const lich = enemy('lich', { bar: 1, charge: 3 });
    expect(under({ reduction: 0.15, left: 5 }, lich)).toEqual({ reduction: 0.2, left: 6 });
  });

  it('Aura de Terror: os outros inimigos têm +15% de DEF enquanto o Cavaleiro vive', () => {
    const sk = enemy('esqueleto', { uid: 1, defense: 20, hp: 500, maxHp: 500, talents: [] });
    const run = (withKnight: boolean) => {
      const list = withKnight ? [sk, enemy('cavaleiro', { uid: 2 })] : [sk];
      const s = resolveCombatEvent(
        heroes(fight(['barbaro'], list), () => ({ bar: 1, attack: 50 })),
        SIMULATION,
        fixedRng(0.5),
      );
      return 500 - s.defense.combat!.enemies.find((e) => e.uid === 1)!.hp;
    };
    expect(run(false)).toBeCloseTo(mitigate(50, 20, 30, 0.1));
    expect(run(true)).toBeCloseTo(mitigate(50, 23, 30, 0.1));
  });

  it('Abominação: Vômito corta a cura; ao cair solta Zumbis (5 com Ninhada), até o limite de campo', () => {
    const vomit = enemy('abominacao', { bar: 1, charge: 4, talents: [] });
    const s = resolveCombatEvent(fight(['paladino'], [vomit]), SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.heroes[0]!.healCut).toEqual({ reduction: 0.3, left: 5 });
    const drop = (talents: string[], others: Combatant[] = []) => {
      const ab = enemy('abominacao', { uid: 1, hp: 1, talents });
      const s1 = heroes(fight(['barbaro'], [ab, ...others]), () => ({ bar: 1, attack: 999 }));
      const after = resolveCombatEvent(s1, SIMULATION, fixedRng(0.5)).defense.combat!.enemies;
      return after.filter((e) => e.enemyId === 'zumbi' && e.summoned).length;
    };
    expect(drop([])).toBe(3);
    expect(drop(['ninhada'])).toBe(5);
    const crowd = Array.from({ length: 5 }, (_, i) => enemy('esqueleto', { uid: 10 + i }));
    expect(drop(['ninhada'], crowd)).toBe(SIMULATION.combat.maxEnemies - 5);
  });
});

describe('correções da auditoria v0.3.20', () => {
  it('Garras esquivadas pelo Espectro não deixam sangramento', () => {
    const spec = enemy('espectro');
    const s0 = heroes(fight(['paladino', 'druida'], [spec]), (_, i) =>
      i === 1 ? { bar: 1, charge: 99, form: 'tigre' } : { bar: 0 },
    );
    const dodged = resolveCombatEvent(s0, SIMULATION, fixedRng(0.1));
    expect(dodged.defense.combat!.log.at(-1)!.kind).toBe('dodge');
    expect(dodged.defense.combat!.enemies[0]!.bleed).toBeNull();
  });

  it('herói que cai perde Definhar e corte de cura (volta limpo se reviver)', () => {
    const z = enemy('zumbi', { bar: 1, charge: 0, attack: 9999 });
    const s0 = heroes(fight(['paladino'], [z]), () => ({
      hp: 1,
      weaken: { reduction: 0.15, left: 5 },
      healCut: { reduction: 0.3, left: 5 },
    }));
    const pal = resolveCombatEvent(s0, SIMULATION, fixedRng(0.5)).defense.combat!.heroes[0]!;
    expect(pal.hp).toBe(0);
    expect(pal.weaken).toBeNull();
    expect(pal.healCut).toBeNull();
  });

  it('no amanhecer, inimigo da fila bate com os talentos de stat da noite', () => {
    const s0 = fight(['paladino'], []);
    const c = { ...s0.defense.combat!, pending: [{ enemyId: 'esqueleto' as const, rarity: 'comum' as const, in: 5 }] };
    const base = enemyStats('esqueleto', 'comum', 50, SIMULATION).attack;
    // Ossos Afiados (+20% ATQ), com o arredondamento dos stats.
    const ratio = dawnHits(c, s0, SIMULATION).damage / (base * SIMULATION.combat.dawnSurvivorHit);
    expect(ratio).toBeGreaterThan(1.15);
    expect(ratio).toBeLessThan(1.25);
  });
});

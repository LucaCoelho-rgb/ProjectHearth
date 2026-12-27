import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import type { WaveEntry } from './combat';
import { applyAction } from './actions';
import { gainXp, heroStatBreakdown, heroStats, levelModifiers, makeHero, xpToNext } from './heroes';
import { addItem } from './inventory';
import { step } from './loop';
import { migrate } from './save';
import { createInitialState, type GameState } from './state';
import { fixedRng } from './test-utils';

const L = SIMULATION.leveling;
const hero = (level = 1, xp = 0) => ({ ...makeHero(1, 'paladino', 'comum', fixedRng(0.1), SIMULATION), level, xp });

describe('curva de XP', () => {
  it('nível L → L+1 custa 20 × L', () => {
    expect([1, 2, 3, 10].map((l) => xpToNext(l, L))).toEqual([20, 40, 60, 200]);
  });

  it('sobe vários níveis de uma vez e guarda a sobra', () => {
    // 20 (1→2) + 40 (2→3) = 60; sobram 15 no nível 3.
    expect(gainXp(hero(), 75, L)).toMatchObject({ level: 3, xp: 15 });
    expect(gainXp(hero(1, 10), 9, L)).toMatchObject({ level: 1, xp: 19 });
    expect(gainXp(hero(1, 10), 10, L)).toMatchObject({ level: 2, xp: 0 });
  });

  it('XP zero ou negativo não muda nada', () => {
    const h = hero(2, 5);
    expect(gainXp(h, 0, L)).toBe(h);
    expect(gainXp(h, -3, L)).toBe(h);
  });
});

describe('bônus de nível', () => {
  it('nível 1 não tem bônus; cada nível acima dá +8% em Força, Constituição e Agilidade (velocidade não)', () => {
    expect(levelModifiers(hero(), L)).toEqual([]);
    const mods = levelModifiers(hero(4), L);
    expect(mods.map((m) => m.stat)).toEqual(['strength', 'constitution', 'agility']);
    for (const m of mods) expect(m).toMatchObject({ source: 'nível', percent: expect.closeTo(0.24) });
  });

  it('depois do nível 20, cada nível dá +4%', () => {
    expect(levelModifiers(hero(20), L)[0]!.percent).toBeCloseTo(1.52);
    expect(levelModifiers(hero(25), L)[0]!.percent).toBeCloseTo(1.52 + 5 * 0.04);
  });

  it('entra no Σ% dos stats e aparece no detalhamento', () => {
    // Paladino comum nível 6 (+40%): Força 84, Constituição 140, Agilidade 28 → HP 130 × 1,4,
    // ATQ 13,33 × 0,84, DEF 12 × (1 + 0,66 × 0,4).
    expect(heroStats(hero(6), SIMULATION)).toEqual({
      hp: 182,
      attack: 11,
      defense: 15,
      speed: 0.9,
      strength: 84,
      constitution: 140,
      agility: 28,
    });
    const b = heroStatBreakdown(hero(6), SIMULATION);
    expect(b.constitution.percent).toEqual([{ source: 'nível', value: expect.closeTo(0.4) }]);
    expect(b.hp.multipliers).toEqual([{ source: 'atributos', value: expect.closeTo(1.4) }]);
    expect(b.speed.percent).toEqual([]);
  });

  it('fome continua no fim, depois do nível', () => {
    expect(heroStats({ ...hero(6), hungry: true }, SIMULATION).attack).toBe(6);
  });
});

describe('XP no combate', () => {
  function setup(wave: WaveEntry[]): GameState {
    const s = { ...createInitialState(7), isPaused: false };
    s.heroes.guaranteedDone = true;
    s.heroes.team = [
      makeHero(1, 'druida', 'comum', fixedRng(0.1), SIMULATION),
      makeHero(2, 'barbaro', 'comum', fixedRng(0.1), SIMULATION),
    ];
    s.defense.nextWave = wave;
    for (const [d, r] of [
      ['bife_temperado', 'comum'],
      ['carne_cozida_fina', 'incomum'],
    ] as const) {
      s.inventory = addItem(s.inventory, d, r, 4, SIMULATION.inventory).inventory;
    }
    return applyAction(s, { type: 'skipToNight' }, SIMULATION).state;
  }
  const run = (s: GameState, seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 0.1) s = step(s, 0.1, SIMULATION);
    return s;
  };

  it('cada herói da noite recebe o XP inteiro de cada abate; o nível sobe no amanhecer', () => {
    const wave: WaveEntry[] = [
      { enemyId: 'esqueleto', rarity: 'comum' },
      { enemyId: 'esqueleto', rarity: 'comum' },
    ];
    let s = setup(wave);
    s = run(s, 3);
    // Durante a noite o XP só se acumula no combate.
    expect(s.heroes.team.every((h) => h.level === 1 && h.xp === 0)).toBe(true);
    s = run(s, 40);
    expect(s.clock.phase).toBe('day');
    const r = s.defense.lastReport!;
    expect(r.xp).toBe(2 * SIMULATION.enemies.esqueleto.xp);
    // 20 XP = exatamente o nível 2.
    expect(s.heroes.team.map((h) => [h.level, h.xp])).toEqual([
      [2, 0],
      [2, 0],
    ]);
    expect(r.levelUps.map((u) => u.level)).toEqual([2, 2]);
  });

  it('herói que não lutou (caído desde antes) não ganha XP', () => {
    let s = setup([{ enemyId: 'esqueleto', rarity: 'comum' }]);
    // Tira o Bárbaro do combate como se já estivesse caído.
    s = {
      ...s,
      defense: {
        ...s.defense,
        combat: { ...s.defense.combat!, heroes: s.defense.combat!.heroes.filter((u) => u.heroId === 1) },
      },
    };
    s = run(s, 40);
    expect(s.heroes.team.find((h) => h.id === 1)!.xp).toBe(10);
    expect(s.heroes.team.find((h) => h.id === 2)!.xp).toBe(0);
  });
});

describe('save v16', () => {
  it('migra do schema 15: XP zerado no combate e no relatório', () => {
    const state = createInitialState();
    const { xp: _xp, ...combatRest } = {
      night: 1,
      heroes: [],
      enemies: [],
      pending: [],
      nextUid: 1,
      log: [],
      kills: 0,
      gold: 0,
      xp: 0,
      drops: 0,
      tavernDamage: 0,
    };
    const report = { night: 1, won: true, kills: 2, gold: 7, drops: 0, tavernDamage: 3, fallen: [], unlocked: [] };
    const old = {
      schemaVersion: 15,
      savedAt: 1,
      state: { ...state, schemaVersion: 15, defense: { ...state.defense, combat: combatRest, lastReport: report } },
    };
    const r = migrate(old);
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.defense.combat!.xp).toBe(0);
    expect(r.save.state.defense.lastReport).toMatchObject({ xp: 0, levelUps: [] });
  });
});

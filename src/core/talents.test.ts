import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import { TALENTS, TALENT_PATHS } from '../data/talents';
import type { HeroClassId } from '../data/heroes';
import { applyAction } from './actions';
import { mitigate, resolveCombatEvent, startCombat, type Combatant } from './combat';
import { druidForm, effectiveStats, isTaunting } from './combat/units';
import { heroStats, makeHero, type Hero } from './heroes';
import { selectDefense, selectHeroes, selectHeroSheet, selectTalentTree } from './selectors';
import { deserialize, migrate, serialize } from './save';
import { createInitialState, type GameState } from './state';
import { learnBlocker, respecCost, talentBonuses, talentPointsFree, talentSpecial } from './talents';
import { fixedRng } from './test-utils';

const T = SIMULATION.talents;
const hero = (classId: HeroClassId, level = 1, talents: string[] = []): Hero => ({
  ...makeHero(1, classId, 'comum', fixedRng(0.1), SIMULATION),
  level,
  talents,
});

describe('catálogo', () => {
  it('cada classe tem 2 caminhos; cada caminho tem 2 + 2 + 1 talentos', () => {
    expect(Object.keys(TALENTS)).toHaveLength(40);
    for (const path of Object.values(TALENT_PATHS)) {
      const rows = Object.values(TALENTS)
        .filter((t) => t.path === path.id)
        .map((t) => t.row);
      expect(rows.sort()).toEqual([1, 1, 2, 2, 3]);
      expect(Object.values(TALENTS).every((t) => t.path !== path.id || t.classId === path.classId)).toBe(true);
    }
  });
});

describe('pontos e fileiras', () => {
  it('1 ponto a cada 3 níveis', () => {
    expect([1, 2, 3, 5, 6, 9, 16].map((l) => talentPointsFree(hero('barbaro', l), T))).toEqual([0, 0, 1, 1, 2, 3, 5]);
    expect(talentPointsFree(hero('barbaro', 6, ['lamina_afiada']), T)).toBe(1);
  });

  it('fileira 2 abre com 2 pontos no caminho e a 3 com 4', () => {
    const h = hero('barbaro', 15, ['lamina_afiada']);
    expect(learnBlocker(h, 'ritmo_de_guerra', T)).toBe('row');
    // Ponto no outro caminho não conta.
    expect(learnBlocker({ ...h, talents: ['lamina_afiada', 'pele_grossa'] }, 'ritmo_de_guerra', T)).toBe('row');
    const two = { ...h, talents: ['lamina_afiada', 'golpe_pesado'] };
    expect(learnBlocker(two, 'ritmo_de_guerra', T)).toBeNull();
    expect(learnBlocker({ ...two, talents: [...two.talents, 'executor'] }, 'carnificina', T)).toBe('row');
    const four = { ...two, talents: [...two.talents, 'executor', 'ritmo_de_guerra'] };
    expect(learnBlocker(four, 'carnificina', T)).toBeNull();
  });

  it('sem ponto, talento de outra classe ou repetido não dá', () => {
    expect(learnBlocker(hero('barbaro', 2), 'lamina_afiada', T)).toBe('points');
    expect(learnBlocker(hero('barbaro', 3), 'bastiao', T)).toBe('class');
    expect(learnBlocker(hero('barbaro', 6, ['lamina_afiada']), 'lamina_afiada', T)).toBe('learned');
  });
});

describe('talentos na tela e na escolha do tank', () => {
  const team = (...heroes: Hero[]) => {
    const s = createInitialState(1);
    s.heroes.team = heroes.map((h, i) => ({ ...h, id: i + 1 }));
    return s;
  };

  it('Druida com Espírito do Tigre não ocupa a vaga de tank do Paladino', () => {
    const s = team(hero('druida', 15, ['espirito_do_tigre']), hero('paladino'));
    const c = startCombat(s, SIMULATION).defense.combat!;
    expect(c.heroes.map((h) => isTaunting(h, c.heroes, SIMULATION))).toEqual([false, true]);
    expect(selectHeroes(s, SIMULATION).team.map((h) => h.isMainTank)).toEqual([false, true]);
    // Sem o talento, o Druida acima continua sendo o tank.
    const normal = team(hero('druida'), hero('paladino'));
    expect(selectHeroes(normal, SIMULATION).team.map((h) => h.isMainTank)).toEqual([true, false]);
  });

  it('o combate mostra a carga da habilidade com o talento', () => {
    const every = (h: Hero) =>
      selectDefense(startCombat(team(h), SIMULATION), SIMULATION).combat!.heroes[0]!.special!.every;
    expect(every(hero('barbaro'))).toBe(4);
    expect(every(hero('barbaro', 15, ['ritmo_de_guerra']))).toBe(3);
  });
});

describe('ações', () => {
  function state(level: number, talents: string[] = []): GameState {
    const s = createInitialState(1);
    s.heroes.team = [hero('paladino', level, talents)];
    s.resources.gold = 100;
    return s;
  }

  it('aprende de Dia; de noite não', () => {
    const r = applyAction(state(3), { type: 'learnTalent', heroId: 1, talentId: 'bastiao' }, SIMULATION);
    expect(r.ok && r.state.heroes.team[0]!.talents).toEqual(['bastiao']);
    const night = { ...state(3), clock: { ...state(3).clock, phase: 'night' as const } };
    expect(applyAction(night, { type: 'learnTalent', heroId: 1, talentId: 'bastiao' }, SIMULATION)).toMatchObject({
      ok: false,
      error: 'not-day',
    });
    expect(applyAction(state(2), { type: 'learnTalent', heroId: 1, talentId: 'bastiao' }, SIMULATION)).toMatchObject({
      ok: false,
      error: 'talent-unavailable',
    });
  });

  it('respec custa 20 de ouro por ponto e devolve todos os pontos', () => {
    const s = state(6, ['bastiao', 'fervor']);
    expect(respecCost(s.heroes.team[0]!, T)).toBe(40);
    const r = applyAction(s, { type: 'respecTalents', heroId: 1 }, SIMULATION);
    expect(r.ok && r.state.heroes.team[0]!.talents).toEqual([]);
    expect(r.state.resources.gold).toBe(60);
    expect(applyAction(state(6), { type: 'respecTalents', heroId: 1 }, SIMULATION)).toMatchObject({
      error: 'no-talents',
    });
  });

  it('a árvore mostra pontos livres, fileiras e bloqueios', () => {
    const tree = selectTalentTree(state(6, ['bastiao']), SIMULATION, 1)!;
    expect(tree.pointsFree).toBe(1);
    expect(tree.nextPointLevel).toBe(9);
    const prot = tree.paths.find((p) => p.id === 'protecao')!;
    expect(prot.rows.map((r) => r.unlocked)).toEqual([true, false, false]);
    expect(prot.rows[0]!.talents.find((t) => t.id === 'bastiao')).toMatchObject({ learned: true, canLearn: false });
    expect(prot.rows[1]!.talents[0]).toMatchObject({ canLearn: false, blocker: 'row' });
    expect(tree.respec).toMatchObject({ cost: 20, canRespec: true });
  });
});

describe('efeitos de stat e de habilidade', () => {
  it('talento de stat soma no Σ% e aparece na ficha como "Talentos"', () => {
    // Paladino: HP 130; Bastião +15% = 149,5 → 150 (arredondado).
    expect(heroStats(hero('paladino', 1, ['bastiao']), SIMULATION).hp).toBe(150);
    const s = createInitialState(1);
    s.heroes.team = [hero('paladino', 1, ['bastiao'])];
    const line = selectHeroSheet(s, SIMULATION, 1)!.rows[0]!.lines.find((l) => l.source === 'talentos')!;
    expect(line.amount).toBeCloseTo(19.5);
  });

  it('talentos trocam números da habilidade (o menor "a cada" vence)', () => {
    const cura = SIMULATION.classes.sacerdote.special;
    const s = talentSpecial(cura, talentBonuses(['maos_benditas', 'graca', 'ressurreicao'], T));
    expect(s).toMatchObject({ every: 2, power: 0.4, revive: 0.6 });
    const forma = talentSpecial(
      SIMULATION.classes.druida.special,
      talentBonuses(['regeneracao_forte', 'ferida_profunda', 'espirito_do_tigre'], T),
    );
    expect(forma).toMatchObject({ every: 3, bear: { perSecond: 0.015 }, tiger: { bleed: 0.8 } });
  });
});

describe('gatilhos no combate', () => {
  const unit = (over: Partial<Combatant>): Combatant => ({
    uid: 9,
    side: 'enemy',
    heroId: null,
    classId: null,
    enemyId: 'esqueleto',
    name: 'Esqueleto',
    rarity: 'comum',
    maxHp: 500,
    hp: 500,
    attack: 20,
    defense: 0,
    speed: 0.001,
    bar: 0,
    charge: 0,
    shield: 0,
    form: null,
    summoned: false,
    regen: null,
    bleed: null,
    taunt: null,
    talents: [],
    undyingUsed: false,
    invulnerable: 0,
    weaken: null,
    potential: 0.5,
    gear: 0,
    critChance: 0,
    critDamage: 1.5,
    healCut: null,
    summons: 0,
    ...over,
  });
  function arena(
    classId: HeroClassId,
    talents: string[],
    enemies: Combatant[],
    heroOver: Partial<Combatant> = {},
  ): GameState {
    const s0 = createInitialState(7);
    s0.heroes.team = [hero(classId, 15, talents)];
    s0.clock = { phase: 'night', phaseRemaining: 30, dayNumber: 1 };
    const s = startCombat(s0, SIMULATION);
    const c = s.defense.combat!;
    return {
      ...s,
      defense: { ...s.defense, combat: { ...c, heroes: [{ ...c.heroes[0]!, ...heroOver }], enemies } },
    };
  }
  const act = (s: GameState) => resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
  const h0 = (s: GameState) => s.defense.combat!.heroes[0]!;

  it('Sede de Sangue: o golpe cura 10% do dano', () => {
    let s = arena('barbaro', ['sede_de_sangue'], [unit({})], { bar: 1, hp: 50 });
    const dmg = mitigate(h0(s).attack, 0, 30);
    s = act(s);
    expect(h0(s).hp).toBeCloseTo(50 + dmg * 0.1);
  });

  it('Executor: +50% em inimigo abaixo de 30% da vida', () => {
    let s = arena('barbaro', ['executor'], [unit({ hp: 100 })], { bar: 1 });
    const atk = h0(s).attack;
    s = act(s);
    expect(s.defense.combat!.enemies[0]!.hp).toBe(100 - mitigate(atk * 1.5, 0, 30));
  });

  it('Carnificina: o Golpe Brutal também acerta o inimigo seguinte com metade', () => {
    let s = arena('barbaro', ['carnificina'], [unit({}), unit({ uid: 10 })], { bar: 1, charge: 3 });
    const atk = h0(s).attack;
    s = act(s);
    const [a, b] = s.defense.combat!.enemies;
    expect(500 - a!.hp).toBe(mitigate(atk * 2.5, 0, 30));
    expect(500 - b!.hp).toBe(mitigate(atk * 2.5 * 0.5, 0, 30));
  });

  it('Imortal: cai uma vez por noite e fica com 1 de vida e 3s sem dano', () => {
    let s = arena('barbaro', ['imortal'], [unit({ attack: 400, bar: 1 })], { hp: 5 });
    s = act(s);
    expect(h0(s)).toMatchObject({ hp: 1, undyingUsed: true, invulnerable: 3 });
    expect(s.defense.combat!.log.some((l) => l.kind === 'undying')).toBe(true);
    // Durante a invulnerabilidade, não toma dano.
    s = { ...s, defense: { ...s.defense, combat: { ...s.defense.combat!, enemies: [unit({ attack: 400, bar: 1 })] } } };
    s = act(s);
    expect(h0(s).hp).toBe(1);
  });

  it('Espinhos Sagrados: devolve 20% do dano a quem bateu', () => {
    let s = arena('paladino', ['espinhos_sagrados'], [unit({ bar: 1 })]);
    const def = h0(s).defense;
    s = act(s);
    const dmg = mitigate(20, def, 30);
    expect(s.defense.combat!.enemies[0]!.hp).toBeCloseTo(500 - dmg * 0.2);
  });

  it('Guardião Eterno: recebe 25% menos dano', () => {
    let s = arena('paladino', ['guardiao_eterno'], [unit({ attack: 60, bar: 1 })]);
    const before = h0(s);
    s = act(s);
    expect(before.hp - h0(s).hp).toBe(Math.round(mitigate(60, before.defense, 30) * 0.75));
  });

  it('Muralha Viva: com o Paladino de pé, vaza 20% menos para a taverna', () => {
    const run = (talents: string[]) => {
      const s = arena('paladino', talents, [unit({ attack: 60, bar: 1 })]);
      return s.defense.tavernHp - act(s).defense.tavernHp;
    };
    expect(run(['muralha_viva'])).toBeCloseTo(run([]) * 0.8);
  });

  it('Luz Divina: a cura atinge todos os feridos', () => {
    const s0 = createInitialState(7);
    s0.heroes.team = [
      hero('sacerdote', 15, ['luz_divina']),
      { ...hero('paladino'), id: 2 },
      { ...hero('barbaro'), id: 3 },
    ];
    s0.clock = { phase: 'night', phaseRemaining: 30, dayNumber: 1 };
    let s = startCombat(s0, SIMULATION);
    const c = s.defense.combat!;
    const heroes = c.heroes.map((h, i) => (i === 0 ? { ...h, bar: 1, charge: 3 } : { ...h, hp: h.maxHp * 0.5 }));
    s = { ...s, defense: { ...s.defense, combat: { ...c, heroes, enemies: [unit({})] } } };
    s = act(s);
    const healed = s.defense.combat!.log.filter((l) => l.kind === 'heal').map((l) => l.target);
    expect(healed).toHaveLength(2);
  });

  it('Forma de Sombra: troca a cura por um golpe em todos os inimigos', () => {
    let s = arena('sacerdote', ['forma_de_sombra'], [unit({}), unit({ uid: 10 })], { bar: 1, charge: 3 });
    s = act(s);
    expect(s.defense.combat!.enemies.every((e) => e.hp < 500)).toBe(true);
  });

  it('Pacto Sombrio: sem ninguém para curar, vira golpe de 2,5×', () => {
    let s = arena('sacerdote', ['pacto_sombrio'], [unit({})], { bar: 1, charge: 3 });
    const atk = h0(s).attack;
    s = act(s);
    expect(500 - s.defense.combat!.enemies[0]!.hp).toBe(mitigate(atk * 2.5, 0, 30));
  });

  it('Definhar: o golpe reduz o ATQ do inimigo por 5s', () => {
    let s = arena('sacerdote', ['definhar'], [unit({})], { bar: 1 });
    s = act(s);
    expect(s.defense.combat!.enemies[0]!.weaken).toEqual({ reduction: 0.15, left: 5 });
  });

  it('Ira Crescente: +3% de ataque a cada 10% de vida perdida', () => {
    let s = arena('barbaro', ['ira_crescente'], [unit({})], { bar: 1 });
    const { attack, maxHp } = h0(s);
    h0(s).hp = maxHp / 2;
    s = act(s);
    expect(500 - s.defense.combat!.enemies[0]!.hp).toBe(mitigate(attack * 1.15, 0, 30));
  });

  it('Sem Dor: 15% menos dano, só abaixo de metade da vida', () => {
    const lost = (hp: number) => {
      const s = arena('barbaro', ['sem_dor'], [unit({ attack: 60, bar: 1 })]);
      h0(s).hp = h0(s).maxHp * hp;
      return h0(s).hp - h0(act(s)).hp;
    };
    const dmg = mitigate(60, h0(arena('barbaro', ['sem_dor'], [])).defense, 30);
    expect(lost(1)).toBeCloseTo(dmg);
    expect(lost(0.49)).toBeCloseTo(Math.round(dmg * 0.85));
  });

  it('Caçador: +25% de dano só em inimigo sangrando', () => {
    const dealt = (bleed: Combatant['bleed']) => {
      const s = arena('druida', ['cacador'], [unit({ bleed })], { bar: 1 });
      return 500 - act(s).defense.combat!.enemies[0]!.hp;
    };
    const { attack } = effectiveStats(h0(arena('druida', ['cacador'], [])), SIMULATION);
    expect(dealt(null)).toBe(mitigate(attack, 0, 30));
    expect(dealt({ perSecond: 0, left: 5 })).toBe(mitigate(attack * 1.25, 0, 30));
  });

  it('Drenar: metade do dano cura o aliado com menos vida', () => {
    let s = arena('sacerdote', ['drenar'], [unit({})], { bar: 1 });
    const priest = h0(s);
    const ally = (uid: number, hp: number) => ({ ...priest, uid, heroId: uid, talents: [], bar: 0, hp });
    s.defense.combat!.heroes = [priest, ally(20, priest.maxHp - 1), ally(21, 10)];
    s = act(s);
    const dmg = 500 - s.defense.combat!.enemies[0]!.hp;
    expect(s.defense.combat!.heroes.map((h) => h.hp)).toEqual([priest.maxHp, priest.maxHp - 1, 10 + dmg * 0.5]);
  });

  it('Martelo da Justiça: o escudo também causa 1,5× ATQ no primeiro inimigo', () => {
    let s = arena('paladino', ['martelo_da_justica'], [unit({}), unit({ uid: 10 })], { bar: 1, charge: 10 });
    const { attack } = h0(s);
    s = act(s);
    expect(h0(s).shield).toBeGreaterThan(0);
    expect(s.defense.combat!.enemies.map((e) => 500 - e.hp)).toEqual([mitigate(attack * 1.5, 0, 30), 0]);
  });

  it('Zelo: +5% de ataque por inimigo em campo, no máximo +25%', () => {
    const dealt = (enemies: number) => {
      const s = arena(
        'paladino',
        ['zelo'],
        Array.from({ length: enemies }, (_, i) => unit({ uid: 10 + i })),
        { bar: 1, attack: 100 },
      );
      return 500 - act(s).defense.combat!.enemies[0]!.hp;
    };
    expect(dealt(3)).toBe(115);
    expect(dealt(8)).toBe(125);
  });

  it('Vingador: com escudo, +50% de dano e Espinhos em dobro', () => {
    const dealt = (shield: number) => {
      const s = arena('paladino', ['vingador'], [unit({})], { bar: 1, attack: 100, shield });
      return 500 - act(s).defense.combat!.enemies[0]!.hp;
    };
    expect(dealt(0)).toBe(100);
    expect(dealt(50)).toBe(150);
    const thorns = (shield: number) => {
      const s = arena('paladino', ['espinhos_sagrados', 'vingador'], [unit({ bar: 1 })], { shield });
      return 500 - act(s).defense.combat!.enemies[0]!.hp;
    };
    expect(thorns(50)).toBeCloseTo(thorns(0) * 2);
  });

  it('Guardião Eterno: o escudo cura 10% da vida de quem recebe', () => {
    let s = arena('paladino', ['guardiao_eterno'], [unit({})], { bar: 1, charge: 10 });
    const { maxHp } = h0(s);
    h0(s).hp = maxHp / 2;
    s = act(s);
    expect(h0(s).hp).toBeCloseTo(maxHp * 0.6);
  });

  it('Agilidade Felina e Casca de Carvalho trocam os números da forma', () => {
    const druid = h0(arena('druida', [], []));
    const stats = (form: 'urso' | 'tigre', talents: string[]) =>
      effectiveStats({ ...druid, form, talents, defense: 100, speed: 1 }, SIMULATION);
    expect(stats('tigre', []).speed).toBeCloseTo(1.2);
    expect(stats('tigre', ['agilidade_felina']).speed).toBeCloseTo(1.3);
    expect(stats('urso', []).defense).toBeCloseTo(150);
    expect(stats('urso', ['casca_de_carvalho']).defense).toBeCloseTo(175);
  });

  it('Espírito do Urso/Tigre fixa a forma; Rugido faz o Urso atrair os ataques', () => {
    const s = arena('druida', ['espirito_do_tigre'], [unit({})]);
    expect(druidForm(h0(s), s.defense.combat!.heroes, SIMULATION)).toBe('tigre');
    const bear = { ...h0(s), talents: ['rugido'], form: 'urso' as const };
    // Sozinho ele já é o tank; com um Paladino na frente, o Rugido ainda atrai.
    const pal = { ...bear, uid: 2, heroId: 2, classId: 'paladino' as const, talents: [], form: null };
    expect(isTaunting(bear, [pal, bear], SIMULATION)).toBe(true);
    expect(isTaunting({ ...bear, talents: [] }, [pal, bear], SIMULATION)).toBe(false);
  });
});

describe('save v18', () => {
  it('migra do schema 17: heróis sem talentos', () => {
    const state = createInitialState();
    const { talents: _t, ...old } = hero('paladino', 4);
    const r = migrate({
      schemaVersion: 17,
      savedAt: 1,
      state: { ...state, schemaVersion: 17, heroes: { ...state.heroes, team: [old] } },
    });
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.heroes.team[0]!.talents).toEqual([]);
  });

  it('talentos sobrevivem a salvar e carregar', () => {
    const state = createInitialState();
    state.heroes.team = [hero('paladino', 6, ['bastiao', 'fervor'])];
    const r = deserialize(serialize(state, 1));
    expect(r.ok && r.save.state.heroes.team[0]!.talents).toEqual(['bastiao', 'fervor']);
  });
});

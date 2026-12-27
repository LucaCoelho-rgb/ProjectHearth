import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import type { HeroClassId } from '../data/heroes';
import type { RarityId } from '../data/rarities';
import { applyAction } from './actions';
import {
  damageRange,
  dawnHits,
  effectiveStats,
  elapseCombat,
  enemyPotentialConfig,
  makeEnemy,
  endCombat,
  enemyStats,
  nightScale,
  mitigate,
  nextCombatEvent,
  resolveCombatEvent,
  isBossNight,
  rollWave,
  spawnInterval,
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
const skeletons = (n: number): WaveEntry[] =>
  Array.from({ length: n }, () => ({ enemyId: 'esqueleto', rarity: 'comum' }));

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

describe('ondas', () => {
  it('Noite 1 = 2 Esqueletos, sem gastar RNG', () => {
    const rng = () => {
      throw new Error('não deveria sortear');
    };
    expect(rollWave(1, SIMULATION, rng)).toEqual(skeletons(2));
  });

  it('o orçamento cresce por noite e o Lich vem no fim das noites de chefe', () => {
    const boss = C.firstBossNight;
    const wave = rollWave(boss, SIMULATION, fixedRng(0.5, 0.1, 0.9));
    const cost = wave.reduce((n, w) => n + SIMULATION.enemies[w.enemyId].cost, 0);
    expect(cost).toBe(C.waveBudget.base + C.waveBudget.perNight * boss);
    expect(wave.at(-1)).toEqual({ enemyId: 'lich', rarity: 'epico' });
    expect(rollWave(boss - 1, SIMULATION, fixedRng(0.5)).some((w) => w.enemyId === 'lich')).toBe(false);
    expect(rollWave(5, SIMULATION, fixedRng(0.5)).some((w) => w.enemyId === 'lich')).toBe(false);
  });

  it('a noite depois do chefe tem 25% a menos de orçamento', () => {
    const after = C.firstBossNight + 1;
    const cost = rollWave(after, SIMULATION, fixedRng(0.5)).reduce((n, w) => n + SIMULATION.enemies[w.enemyId].cost, 0);
    expect(cost).toBe(Math.floor((C.waveBudget.base + C.waveBudget.perNight * after) * 0.75));
  });

  it('escala da noite: 7% por noite até a 45 e 12% depois', () => {
    expect(nightScale(1, C)).toBe(0);
    expect(nightScale(45, C)).toBeCloseTo(0.07 * 44);
    expect(nightScale(46, C)).toBeCloseTo(0.07 * 44 + 0.12);
    expect(nightScale(100, C)).toBeCloseTo(0.07 * 44 + 0.12 * 55);
  });

  it('chefe na noite da última receita e depois a cada bossEvery noites', () => {
    const last = Math.max(...C.recipeUnlocks.map((u) => u.night));
    expect(C.firstBossNight).toBe(last);
    expect(isBossNight(last, C)).toBe(true);
    expect(isBossNight(last + C.bossEvery, C)).toBe(true);
    expect(isBossNight(last + 1, C)).toBe(false);
    expect(isBossNight(last - 1, C)).toBe(false);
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

  it('com dano mínimo, defesa alta ainda deixa passar a fração do ataque bruto', () => {
    expect(C.minDamageFraction).toBe(0.1);
    // 45 × 30/(30 + 217) ≈ 5,5 → mínimo 10% = 4,5: vale o maior.
    expect(mitigate(45, 217, 30, 0.1)).toBe(5);
    // 45 × 30/(30 + 600) ≈ 2,1 → o mínimo de 10% vence.
    expect(mitigate(45, 600, 30, 0.1)).toBe(5);
    expect(mitigate(100, 1000, 30, 0.1)).toBe(10);
    expect(mitigate(100, 1000, 30)).toBe(3);
  });

  it('golpe em herói vaza 30/(30 + defesa) do dano para a taverna', () => {
    let s = startCombat(
      { ...setup([['paladino', 'comum']], []), clock: { phase: 'night', phaseRemaining: 30, dayNumber: 1 } },
      SIMULATION,
    );
    const c = s.defense.combat!;
    s = { ...s, defense: { ...s.defense, combat: { ...c, enemies: [unit({ uid: 9, attack: 20, bar: 1 })] } } };
    const pal = s.defense.combat!.heroes[0]!;
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    const dmg = mitigate(20, pal.defense, 30);
    expect(s.defense.combat!.heroes[0]!.hp).toBe(pal.hp - dmg);
    expect(s.defense.tavernHp).toBeCloseTo(C.tavernMaxHp - (dmg * 30) / (30 + pal.defense));
  });

  it('crítico: chance e dano pela Agilidade nos heróis; o golpe crítico multiplica o dano e aparece no registro', () => {
    let s = startCombat(
      { ...setup([['barbaro', 'comum']], []), clock: { phase: 'night', phaseRemaining: 30, dayNumber: 1 } },
      SIMULATION,
    );
    // Bárbaro comum: Agilidade 6 → 5% + 3% de chance, 150% + 6% de dano.
    expect(s.defense.combat!.heroes[0]).toMatchObject({ critChance: 0.08, critDamage: expect.closeTo(1.56) });
    const c = s.defense.combat!;
    const crit = unit({ uid: 9, attack: 20, bar: 1, critChance: 1, critDamage: 2 });
    s = { ...s, defense: { ...s.defense, combat: { ...c, enemies: [crit] } } };
    const hero = s.defense.combat!.heroes[0]!;
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.heroes[0]!.hp).toBe(hero.hp - mitigate(40, hero.defense, 30));
    expect(s.defense.combat!.log.find((e) => e.kind === 'hit')).toMatchObject({ crit: true });
  });

  it('cada golpe varia ±15% antes da defesa; a faixa exibida é arredondada', () => {
    const base = () => {
      let s = startCombat(
        { ...setup([['paladino', 'comum']], []), clock: { phase: 'night', phaseRemaining: 30, dayNumber: 1 } },
        SIMULATION,
      );
      const c = s.defense.combat!;
      s = { ...s, defense: { ...s.defense, combat: { ...c, enemies: [unit({ uid: 9, attack: 40, bar: 1 })] } } };
      return s;
    };
    const s0 = base();
    const pal = s0.defense.combat!.heroes[0]!;
    const low = resolveCombatEvent(base(), SIMULATION, fixedRng(0));
    const high = resolveCombatEvent(base(), SIMULATION, fixedRng(0.999999));
    expect(pal.hp - low.defense.combat!.heroes[0]!.hp).toBe(mitigate(40 * 0.85, pal.defense, 30));
    expect(pal.hp - high.defense.combat!.heroes[0]!.hp).toBe(mitigate(40 * 1.15, pal.defense, 30));
    expect(damageRange(14, 0.15)).toEqual({ min: 12, max: 16 });
  });

  it('sem heróis de pé, o golpe acerta a taverna em cheio (e tira 2 de reputação)', () => {
    const start = setup([], skeletons(1));
    start.reputation = { ...start.reputation, points: 10 };
    let s = night(start);
    // Até −15% de velocidade pelo Potencial: o primeiro golpe pode demorar um pouco mais.
    s = run(s, C.firstSpawnSeconds + C.actionSeconds / 0.85 + 0.05);
    // Golpe inteiro na taverna, com a variação de ±15%.
    const atk = SIMULATION.enemies.esqueleto.base.attack;
    const lost = C.tavernMaxHp - s.defense.tavernHp;
    expect(lost).toBeGreaterThanOrEqual(atk * 0.85 - 1e-9);
    expect(lost).toBeLessThanOrEqual(atk * 1.15 + 1e-9);
    expect(s.defense.combat!.log.at(-1)).toMatchObject({
      kind: 'tavern',
      actor: 'Esqueleto',
      amount: Math.round(lost),
    });
    expect(s.reputation.points).toBe(8);
  });
});

describe('Potencial dos inimigos', () => {
  it('o teto positivo cresce até a noite 40 e o negativo some entre as noites 40 e 80', () => {
    const at = (n: number) => enemyPotentialConfig(n, C);
    expect(at(1)).toMatchObject({ range: 0, negativeRange: 0.45 });
    expect(at(10).range).toBeCloseTo(0.45 * (9 / 39));
    expect(at(40)).toMatchObject({ range: 0.45, negativeRange: 0.45 });
    expect(at(60).negativeRange).toBeCloseTo(0.225);
    expect(at(80)).toMatchObject({ range: 0.45, negativeRange: 0 });
    expect(at(120)).toMatchObject({ range: 0.45, negativeRange: 0 });
  });

  it('o inimigo entra com o Potencial sorteado nos stats e a nota na faixa cheia', () => {
    const w: WaveEntry = { enemyId: 'zumbi', rarity: 'incomum' };
    // 0,9 → lado positivo; 0,999… ≈ topo da curva (0,45 × 1³ na noite 40).
    const top = makeEnemy(1, w, 40, false, SIMULATION, fixedRng(0.9, 0.999999));
    const neutral = enemyStats('zumbi', 'incomum', 40, SIMULATION);
    expect(top.maxHp).toBeGreaterThan(neutral.hp * 1.4);
    expect(top.potential).toBeCloseTo(1, 2);
    // Noite 1: lado positivo travado em 0, então o melhor sorteio é neutro.
    const early = makeEnemy(1, w, 1, false, SIMULATION, fixedRng(0.9, 0.999999));
    expect(early.maxHp).toBe(enemyStats('zumbi', 'incomum', 1, SIMULATION).hp);
    expect(early.potential).toBeCloseTo(0.5);
    // Lado negativo no máximo: −45% em tudo, nota 0.
    const low = makeEnemy(1, w, 40, false, SIMULATION, fixedRng(0.1, 0.999999));
    expect(low.potential).toBeCloseTo(0, 2);
    // Velocidade: um terço da faixa (−15%).
    expect(low.speed).toBe(Math.round(neutral.speed * 0.85 * 100) / 100);
  });

  it('as relíquias dos heróis (Sangue Nobre) não mexem no Potencial dos inimigos', () => {
    const relic = { ...SIMULATION, potential: { ...SIMULATION.potential, negativeRange: 0 } };
    const w: WaveEntry = { enemyId: 'esqueleto', rarity: 'comum' };
    const a = makeEnemy(1, w, 50, false, SIMULATION, fixedRng(0.1, 0.5));
    const b = makeEnemy(1, w, 50, false, relic, fixedRng(0.1, 0.5));
    expect(b).toEqual(a);
  });
});

describe('equipamento dos inimigos', () => {
  it('o item vestido soma nos stats, com o fixo fora da escala da noite; invocado não veste', () => {
    const w: WaveEntry = { enemyId: 'esqueleto', rarity: 'comum' };
    // Sem talentos de vilão, para isolar o item.
    const cfg = { ...SIMULATION, combat: { ...SIMULATION.combat, villainTalents: { nights: [], bossFromNight: 999 } } };
    // Potencial neutro nos 4 stats do inimigo: 0,9 (positivo) e 0 (×0); depois os 3 slots com 0 (todos vestem).
    const neutral = [0.9, 0, 0.9, 0, 0.9, 0, 0.9, 0];
    const rng = fixedRng(...neutral, 0, 0, 0);
    const e = makeEnemy(1, w, 50, false, cfg, rng);
    const plain = enemyStats('esqueleto', 'comum', 50, SIMULATION);
    expect(e.gear).toBe(3);
    // ATQ 5 × a escala da noite 50 (7% × 44 + 12% × 5); a Espada +5 (nível 16) soma depois.
    expect(e.attack).toBe(Math.round(5 * (1 + 0.07 * 44 + 0.12 * 5)) + 5);
    // Armadura +25 e Amuleto +12,5 de Constituição (nível 16): 100 → 138 (arredonda), HP × 1,38.
    expect(e.maxHp / plain.hp).toBeCloseTo(1.38, 1);
    const summon = makeEnemy(2, w, 50, true, cfg, fixedRng(...neutral, 0, 0, 0));
    expect(summon.gear).toBe(0);
    expect(summon.attack).toBe(plain.attack);
  });

  it('inimigo equipado dá +15% de XP por item', () => {
    let s = startCombat(
      { ...setup([['barbaro', 'comum']], []), clock: { phase: 'night', phaseRemaining: 30, dayNumber: 3 } },
      SIMULATION,
    );
    const c = s.defense.combat!;
    const target = unit({ uid: 9, hp: 1, maxHp: 1, defense: 0, gear: 2 });
    s = { ...s, defense: { ...s.defense, combat: { ...c, enemies: [target] } } };
    s.defense.combat!.heroes[0]!.bar = 1;
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.xp).toBe(Math.round(SIMULATION.enemies.esqueleto.xp * 1.3));
  });
});

describe('ritmo e amanhecer', () => {
  it('o intervalo de entrada cai 0,05 s por noite depois da 10, até 0,75 s', () => {
    expect(spawnInterval(1, C)).toBe(2);
    expect(spawnInterval(10, C)).toBe(2);
    expect(spawnInterval(20, C)).toBeCloseTo(1.5);
    expect(spawnInterval(35, C)).toBeCloseTo(0.75);
    expect(spawnInterval(80, C)).toBeCloseTo(0.75);
  });

  it('a fila da noite usa o intervalo daquela noite', () => {
    const s0 = setup([['paladino', 'comum']], skeletons(3));
    const s = startCombat({ ...s0, clock: { phase: 'night', phaseRemaining: 45, dayNumber: 30 } }, SIMULATION);
    const times = s.defense.combat!.pending.map((p) => p.in);
    expect(times[1]! - times[0]!).toBeCloseTo(spawnInterval(30, C));
  });

  it('no amanhecer, quem sobrou (em campo ou na fila) bate na taverna com o ATQ', () => {
    const s0 = setup([['paladino', 'comum']], skeletons(2));
    let s = startCombat({ ...s0, clock: { phase: 'night', phaseRemaining: 0, dayNumber: 3 } }, SIMULATION);
    const c = s.defense.combat!;
    s = { ...s, defense: { ...s.defense, combat: { ...c, enemies: [unit({ uid: 9, attack: 12 })] } } };
    const pendingAtk = enemyStats('esqueleto', 'comum', 3, SIMULATION).attack * 2;
    const dawn = dawnHits(s.defense.combat!, s, SIMULATION);
    expect(dawn).toEqual({ survivors: 3, damage: 12 + pendingAtk });
    const after = endCombat({ ...s, clock: { ...s.clock, phase: 'day', dayNumber: 4 } }, SIMULATION, fixedRng(0.5));
    const r = after.defense.lastReport!;
    expect(r).toMatchObject({ won: false, dawnSurvivors: 3, dawnDamage: 12 + pendingAtk });
    expect(r.tavernDamage).toBeCloseTo(12 + pendingAtk);
    expect(after.defense.tavernHp).toBeCloseTo(C.tavernMaxHp - 12 - pendingAtk);
  });

  it('o Reforço reduz o golpe do amanhecer, e ele pode derrubar a taverna', () => {
    const s0 = setup([['paladino', 'comum']], []);
    let s = startCombat({ ...s0, clock: { phase: 'night', phaseRemaining: 0, dayNumber: 3 } }, SIMULATION);
    const c = s.defense.combat!;
    s = { ...s, defense: { ...s.defense, combat: { ...c, enemies: [unit({ uid: 9, attack: 100 })] } } };
    const reforco = { ...s, upgrades: { ...s.upgrades, reforco: 1 } };
    const factor = 1 - SIMULATION.upgrades.reforco.perLevel;
    expect(dawnHits(reforco.defense.combat!, reforco, SIMULATION).damage).toBeCloseTo(100 * factor);
    const weak = { ...s, defense: { ...s.defense, tavernHp: 50 } };
    const after = endCombat(
      { ...weak, clock: { ...weak.clock, phase: 'day', dayNumber: 4 } },
      SIMULATION,
      fixedRng(0.5),
    );
    expect(after.defense.tavernHp).toBe(0);
    expect(after.defense.defeated).toBe(true);
    expect(after.defense.lastReport!.dawnDamage).toBe(50);
  });
});

describe('noite completa', () => {
  it('o Druída vence a Noite 1: ouro, relatório, receita nova e próxima onda', () => {
    let s = night(setup([['druida', 'comum']], skeletons(2)));
    expect(s.defense.combat!.heroes[0]!.form).toBe('urso');
    const gold = s.resources.gold;
    s = run(s, 30.5);
    expect(s.clock.phase).toBe('day');
    // A Noite acabou quando a onda caiu, bem antes do teto de 45s: o Dia já andou um pouco.
    expect(s.clock.phaseRemaining).toBeLessThan(60);
    expect(s.clock.phaseRemaining).toBeGreaterThan(30);
    expect(s.defense.combat).toBeNull();
    const r = s.defense.lastReport!;
    // A Noite 1 libera a Cerveja; a Salada só chega na noite 2.
    expect(r).toMatchObject({ night: 1, won: true, kills: 2, fallen: [], unlocked: ['cerveja'] });
    expect(r.gold).toBe(2 * SIMULATION.enemies.esqueleto.gold + C.victoryGold.base + C.victoryGold.perNight);
    expect(s.resources.gold).toBe(gold + r.gold);
    expect(s.stats).toMatchObject({ totalGold: r.gold, enemiesDefeated: 2 });
    expect(s.defense.tavernHp).toBeCloseTo(C.tavernMaxHp - r.tavernDamage);
    expect(r.tavernDamage).toBeGreaterThan(0);
    expect(s.defense.nightsSurvived).toBe(1);
    expect(s.knownRecipes).not.toContain('salada_frutas');
    expect(s.knownRecipes).toContain('cerveja');
    expect(s.defense.nextWave.length).toBeGreaterThan(0);
  });

  it('o resultado não depende do tamanho do passo', () => {
    const a = run(
      night(
        setup(
          [
            ['barbaro', 'comum'],
            ['sacerdote', 'comum'],
          ],
          skeletons(4),
        ),
      ),
      8,
      0.1,
    );
    const b = run(
      night(
        setup(
          [
            ['barbaro', 'comum'],
            ['sacerdote', 'comum'],
          ],
          skeletons(4),
        ),
      ),
      8,
      1,
    );
    // Mesmos eventos e resultados (só ruído de ponto flutuante nas barras).
    const pick = (s: GameState) => ({
      log: s.defense.combat!.log,
      kills: s.defense.combat!.kills,
      hp: [...s.defense.combat!.heroes, ...s.defense.combat!.enemies].map((u) => u.hp),
      tavern: Math.round(s.defense.tavernHp * 1e6),
    });
    expect(pick(b)).toEqual(pick(a));
  });

  it('chefe derrotado conta em bossesDefeated (e em enemiesDefeated); inimigo comum não', () => {
    const weakLich = {
      ...SIMULATION.enemies.lich,
      base: { hp: 1, attack: 0, defense: 0, speed: 1, strength: 10, constitution: 10, agility: 0 },
    };
    const config = { ...SIMULATION, enemies: { ...SIMULATION.enemies, lich: weakLich } };
    const wave: WaveEntry[] = [...skeletons(1), { enemyId: 'lich', rarity: 'comum' }];
    let s = applyAction(setup([['barbaro', 'epico']], wave), { type: 'skipToNight' }, config).state;
    for (let t = 0; t < 30 && s.clock.phase === 'night'; t += 0.1) s = step(s, 0.1, config);
    expect(s.stats.bossesDefeated).toBe(1);
    expect(s.stats.enemiesDefeated).toBeGreaterThanOrEqual(2);
  });

  it('herói caído fica caído, não luta, não paga upkeep e é revivido com ouro de Dia', () => {
    let s = night(
      setup(
        [['sacerdote', 'comum']],
        Array.from({ length: 3 }, () => ({ enemyId: 'lich' as const, rarity: 'epico' as const })),
      ),
    );
    s = { ...s, defense: { ...s.defense, tavernHp: 1e6, tavernMaxHp: 1e6 } };
    s = run(s, 90.5);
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

  it('sem a regra de fim antecipado, a Noite vai até o teto; Pular para o Dia só com a onda toda derrotada', () => {
    const config = { ...SIMULATION, combat: { ...C, endNightWhenWaveCleared: false } };
    let s = night(setup([['druida', 'comum']], skeletons(2)));
    const early = applyAction(s, { type: 'skipToDay' }, config);
    expect(early.ok === false && early.error).toBe('enemies-left');
    for (let t = 0; t < 25; t += 0.1) s = step(s, 0.1, config);
    expect(s.clock.phase).toBe('night');
    expect(s.defense.combat!.enemies.length + s.defense.combat!.pending.length).toBe(0);
    const r = applyAction(s, { type: 'skipToDay' }, config);
    expect(r.ok).toBe(true);
    expect(r.state.clock).toMatchObject({ phase: 'day', dayNumber: 2 });
    expect(r.state.defense.combat).toBeNull();
    expect(r.state.defense.lastReport).toMatchObject({ night: 1, won: true, kills: 2 });
    const day = applyAction(r.state, { type: 'skipToDay' }, config);
    expect(day.ok === false && day.error).toBe('not-night');
  });

  it('a Noite acaba sozinha quando a onda toda cai (mesmo resultado com passos grandes)', () => {
    const start = night(setup([['druida', 'comum']], skeletons(2)));
    const a = run(start, 40, 0.1);
    const b = run(start, 40, 5);
    expect(a.clock.phase).toBe('day');
    expect(a.clock.dayNumber).toBe(2);
    expect(a.defense.lastReport).toMatchObject({ night: 1, won: true, kills: 2 });
    expect(b.clock.phaseRemaining).toBeCloseTo(a.clock.phaseRemaining, 6);
    expect(b.defense.lastReport).toEqual(a.defense.lastReport);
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
    const s = startCombat(
      { ...setup(team, []), clock: { phase: 'night', phaseRemaining: 30, dayNumber: 1 } },
      SIMULATION,
    );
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
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.log.at(-1)).toMatchObject({
      kind: 'special',
      ability: 'Golpe Brutal',
      amount: mitigate(14 * 2.5, 2, 30),
    });
    expect(s.defense.combat!.heroes[0]!.charge).toBe(0);
  });

  it('Paladino: Escudo Sagrado protege todos e os inimigos miram nele', () => {
    let s = arena(
      [
        ['barbaro', 'comum'],
        ['paladino', 'comum'],
      ],
      [unit({ uid: 9, speed: 0.001 })],
    );
    s = withHero(s, 1, { bar: 1, charge: 3 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    const amount = Math.round(130 * 0.2);
    expect(s.defense.combat!.heroes.map((h) => h.shield)).toEqual([amount, amount]);
    const c = s.defense.combat!;
    s = { ...s, defense: { ...s.defense, combat: { ...c, enemies: [{ ...c.enemies[0]!, bar: 1 }] } } };
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'hit', target: c.heroes[1]!.name });
    expect(s.defense.combat!.heroes[1]!.hp).toBe(130);
  });

  it('Sacerdote: revive o aliado caído; sem caído, cura quem está ferido', () => {
    let s = arena(
      [
        ['barbaro', 'comum'],
        ['sacerdote', 'comum'],
      ],
      [unit({ uid: 9, speed: 0.001 })],
    );
    s = withHero(s, 0, { hp: 0 });
    s = withHero(s, 1, { bar: 1, charge: 2 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.heroes[0]!.hp).toBe(Math.round(90 * 0.35));
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'revive', ability: 'Luz Restauradora' });
    s = withHero(s, 1, { bar: 1, charge: 2 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.heroes[0]!.hp).toBe(Math.round(90 * 0.35) + Math.round(90 * 0.3));
  });

  it('Druída: Tigre com outro tanque de pé, Urso sozinho ou com pouca vida', () => {
    let s = arena(
      [
        ['paladino', 'comum'],
        ['druida', 'comum'],
      ],
      [unit({ uid: 9, maxHp: 500, hp: 500, speed: 0.001 })],
    );
    expect(s.defense.combat!.heroes[1]!.form).toBe('tigre');
    s = withHero(s, 1, { bar: 1, hp: 30 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.heroes[1]!.form).toBe('urso');
    expect(s.defense.combat!.log.some((e) => e.kind === 'form' && e.ability === 'Urso')).toBe(true);
  });

  it('Druídas: só o primeiro vira Urso tanque; Urso defensivo abaixo de 40% não puxa ataques', () => {
    // Sem Paladino: o 1º Druída é o Urso tanque, o 2º fica Tigre.
    let s = arena(
      [
        ['druida', 'comum'],
        ['druida', 'comum'],
      ],
      [unit({ uid: 9, maxHp: 500, hp: 500, bar: 1 })],
    );
    expect(s.defense.combat!.heroes.map((h) => h.form)).toEqual(['urso', 'tigre']);
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'hit', target: s.defense.combat!.heroes[0]!.name });

    // Paladino na frente: Druída ferido vira Urso só pela defesa; o Paladino segue sendo o alvo.
    s = arena(
      [
        ['paladino', 'comum'],
        ['druida', 'comum'],
      ],
      [unit({ uid: 9, maxHp: 500, hp: 500, speed: 0.001 })],
    );
    expect(s.defense.combat!.heroes[1]!.form).toBe('tigre');
    s = withHero(s, 0, { speed: 0.001 });
    s = withHero(s, 1, { bar: 1, hp: 30 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.heroes[1]!.form).toBe('urso');
    const c = s.defense.combat!;
    s = { ...s, defense: { ...s.defense, combat: { ...c, enemies: [{ ...c.enemies[0]!, bar: 1 }] } } };
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'hit', target: c.heroes[0]!.name });

    // Urso tanque caiu: o próximo Druída assume na próxima ação.
    s = arena(
      [
        ['druida', 'comum'],
        ['druida', 'comum'],
      ],
      [unit({ uid: 9, maxHp: 500, hp: 500, speed: 0.001 })],
    );
    s = withHero(s, 0, { hp: 0 });
    s = withHero(s, 1, { bar: 1 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.heroes[1]!.form).toBe('urso');
  });

  it('a ordem da equipe define o tank: Druída à frente do Paladino vira Urso tanque e atrai os ataques', () => {
    let s = arena(
      [
        ['druida', 'comum'],
        ['paladino', 'comum'],
      ],
      [unit({ uid: 9, maxHp: 500, hp: 500, bar: 1 })],
    );
    expect(s.defense.combat!.heroes.map((h) => h.form)).toEqual(['urso', null]);
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    const c = s.defense.combat!;
    expect(c.log.at(-1)).toMatchObject({ kind: 'hit', target: c.heroes[0]!.name });

    // O Druída caiu: o Paladino, próximo da lista, assume e atrai os ataques.
    s = withHero(s, 0, { hp: 0 });
    const c2 = s.defense.combat!;
    s = { ...s, defense: { ...s.defense, combat: { ...c2, enemies: [{ ...c2.enemies[0]!, bar: 1 }] } } };
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'hit', target: c2.heroes[1]!.name });
  });

  it('com dois Paladinos, só o primeiro da ordem atrai os ataques', () => {
    let s = arena(
      [
        ['barbaro', 'comum'],
        ['paladino', 'comum'],
        ['paladino', 'comum'],
      ],
      [unit({ uid: 9, maxHp: 500, hp: 500, bar: 1 })],
    );
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'hit', target: s.defense.combat!.heroes[1]!.name });
  });

  it('Druída Urso: Regeneração cura 1% do HP máximo por segundo por 10s, renovando sem acumular', () => {
    let s = arena([['druida', 'comum']], [unit({ uid: 9, maxHp: 500, hp: 500, speed: 0.001 })]);
    s = withHero(s, 0, { bar: 1, charge: 3, hp: 50 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    const d = s.defense.combat!.heroes[0]!;
    expect(d.regen).toEqual({ perSecond: 1, left: 10 });
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'regen', ability: 'Regeneração', amount: 10 });
    const later = elapseCombat(s.defense.combat, 4, SIMULATION)!;
    expect(later.heroes[0]!.hp).toBeCloseTo(54);
    const end = elapseCombat(later, 20, SIMULATION)!;
    expect(end.heroes[0]!.hp).toBeCloseTo(60);
    expect(end.heroes[0]!.regen).toBeNull();
  });

  it('Druída Tigre: Garras deixam sangramento de 50% do dano em 5s; quem sangra até cair dá ouro', () => {
    let s = arena(
      [
        ['paladino', 'comum'],
        ['druida', 'comum'],
      ],
      [unit({ uid: 9, maxHp: 500, hp: 500, defense: 0, speed: 0.001 })],
    );
    s = withHero(s, 0, { speed: 0.001 });
    s = withHero(s, 1, { bar: 1, charge: 3 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    const dmg = Math.round(10 * 1.5); // Tigre: +50% de ataque, inimigo sem defesa
    const e = s.defense.combat!.enemies[0]!;
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'special', ability: 'Garras', amount: dmg });
    expect(e.bleed!.perSecond * e.bleed!.left).toBeCloseTo(dmg * 0.5);
    expect(e.bleed!.left).toBe(5);

    // Inimigo quase morto: o sangramento o derruba e conta como vitória com ouro.
    const c = s.defense.combat!;
    s = { ...s, defense: { ...s.defense, combat: { ...c, enemies: [{ ...e, hp: 3 }] } } };
    const gold = s.resources.gold;
    const t = nextCombatEvent(s.defense.combat, SIMULATION)!;
    expect(t).toBeCloseTo(3 / e.bleed!.perSecond);
    s = { ...s, defense: { ...s.defense, combat: elapseCombat(s.defense.combat, t, SIMULATION) } };
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.enemies).toEqual([]);
    expect(s.defense.combat!.log.at(-1)).toMatchObject({ kind: 'bleed-down', actor: 'Esqueleto' });
    expect(s.resources.gold).toBe(gold + SIMULATION.enemies.esqueleto.gold);
  });

  it('Necromante invoca Esqueletos; inimigo invocado não dá ouro', () => {
    let s = arena(
      [['paladino', 'comum']],
      [unit({ uid: 9, enemyId: 'necromante', name: 'Necromante', rarity: 'incomum', bar: 1, charge: 2 })],
    );
    s = withHero(s, 0, { speed: 0.001 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    const c = s.defense.combat!;
    expect(c.enemies.map((e) => [e.enemyId, e.summoned])).toEqual([
      ['necromante', false],
      ['esqueleto', true],
    ]);
    expect(nextCombatEvent(c, SIMULATION)).not.toBeNull();
  });

  it('Zumbi: Provocar vai para a frente e reduz 15% do dano por 6s (renova, não acumula)', () => {
    const zombie = (over: Partial<Combatant>) =>
      unit({ uid: 10, enemyId: 'zumbi', name: 'Zumbi', rarity: 'incomum', maxHp: 500, hp: 500, defense: 0, ...over });
    let s = arena(
      [['barbaro', 'comum']],
      [unit({ uid: 9, maxHp: 500, hp: 500, speed: 0.001 }), zombie({ bar: 1, charge: 2 })],
    );
    s = withHero(s, 0, { speed: 0.001 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    let c = s.defense.combat!;
    expect(c.enemies.map((e) => e.enemyId)).toEqual(['zumbi', 'esqueleto']);
    expect(c.enemies[0]!.taunt).toEqual({ reduction: 0.15, left: 6 });
    expect(c.enemies[0]!.charge).toBe(0);
    expect(c.log.at(-1)).toMatchObject({ kind: 'taunt', actor: 'Zumbi', ability: 'Provocar', amount: 15, seconds: 6 });
    expect(c.heroes[0]!.hp).toBe(c.heroes[0]!.maxHp); // provocar ocupa a ação: não atacou

    // O Bárbaro bate no Zumbi (primeiro da fila) com 15% a menos.
    s = withHero(s, 0, { bar: 1, charge: 0 });
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    c = s.defense.combat!;
    const atk = effectiveStats(c.heroes[0]!, SIMULATION).attack;
    expect(c.log.at(-1)).toMatchObject({ kind: 'hit', target: 'Zumbi' });
    expect(c.log.at(-1)!.amount).toBeCloseTo(atk * 0.85);

    // O efeito acaba depois de 6s.
    c = elapseCombat(c, 6, SIMULATION)!;
    expect(c.enemies[0]!.taunt).toBeNull();
  });

  it('Necromante que entra sozinho chega com um Esqueleto invocado na frente', () => {
    let s = arena([['paladino', 'comum']], []);
    const c0 = s.defense.combat!;
    s = {
      ...s,
      defense: {
        ...s.defense,
        combat: { ...c0, pending: [{ enemyId: 'necromante', rarity: 'incomum', in: 0 }] },
      },
    };
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    const c = s.defense.combat!;
    expect(c.enemies.map((e) => [e.enemyId, e.summoned])).toEqual([
      ['esqueleto', true],
      ['necromante', false],
    ]);
    expect(c.log.at(-1)).toMatchObject({ kind: 'escort', actor: 'Necromante', target: 'Esqueleto' });
  });

  it('Necromante com outro inimigo em campo entra normal, no fim da fila', () => {
    let s = arena([['paladino', 'comum']], [unit({ uid: 9 })]);
    const c0 = s.defense.combat!;
    s = {
      ...s,
      defense: {
        ...s.defense,
        combat: { ...c0, pending: [{ enemyId: 'necromante', rarity: 'incomum', in: 0 }] },
      },
    };
    s = resolveCombatEvent(s, SIMULATION, fixedRng(0.5));
    expect(s.defense.combat!.enemies.map((e) => e.enemyId)).toEqual(['esqueleto', 'necromante']);
  });
});

describe('save', () => {
  it('salva e carrega no meio do combate', () => {
    let s = night(
      setup(
        [
          ['druida', 'comum'],
          ['paladino', 'comum'],
        ],
        skeletons(3),
      ),
    );
    s = run(s, 6);
    expect(s.defense.combat!.enemies.length + s.defense.combat!.log.length).toBeGreaterThan(0);
    const r = deserialize(serialize(s, 1));
    expect(r.ok && r.save.state).toEqual(s);
  });
});

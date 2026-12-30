import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import { applyAction } from './actions';
import { addItem } from './inventory';
import { step } from './loop';
import { capacity } from './service';
import { deserialize, migrate, serialize } from './save';
import { selectDefense, selectRunSummary, selectUpgrades } from './selectors';
import { createInitialState, type GameState } from './state';
import { damagePenalty, effectiveConfig, repairCost, upgradeCost } from './upgrades';

const rich = (gold = 1000): GameState => ({ ...createInitialState(3), resources: { gold } });
const act = (s: GameState, a: Parameters<typeof applyAction>[1]) => applyAction(s, a, SIMULATION);

describe('upgrades', () => {
  it('custo = base × 1,5^nível; null no máximo; Muralhas e Reforço até 5, Fogão e Despensa sem teto', () => {
    const def = SIMULATION.upgrades.despensa;
    expect([0, 1, 2, 30].map((l) => upgradeCost(def, l, SIMULATION.tavern))).toEqual([40, 60, 90, 7670042]);
    const cardapio = SIMULATION.upgrades.cardapio;
    expect(upgradeCost(cardapio, cardapio.maxLevel, SIMULATION.tavern)).toBeNull();
    expect(
      (['muralhas', 'reforco', 'fogao', 'despensa'] as const).map((id) => SIMULATION.upgrades[id].maxLevel),
    ).toEqual([5, 5, Infinity, Infinity]);
  });

  it('Muralhas: +100 HP máximo e cura 100; só de Dia; Cardápio para no nível máximo', () => {
    let s = rich();
    s.defense.tavernHp = 250;
    s = act(s, { type: 'buyUpgrade', upgradeId: 'muralhas' }).state;
    expect(s.resources.gold).toBe(960);
    expect(s.defense).toMatchObject({ tavernMaxHp: 500, tavernHp: 350 });
    for (let i = 0; i < 2; i++) s = act(s, { type: 'buyUpgrade', upgradeId: 'cardapio' }).state;
    expect(s.upgrades.cardapio).toBe(2);
    const max = act(s, { type: 'buyUpgrade', upgradeId: 'cardapio' });
    expect(max.ok === false && max.error).toBe('max-level');
    const night = act(
      { ...rich(), clock: { ...s.clock, phase: 'night' } },
      { type: 'buyUpgrade', upgradeId: 'reforco' },
    );
    expect(night.ok === false && night.error).toBe('not-day');
    const poor = act(rich(10), { type: 'buyUpgrade', upgradeId: 'reforco' });
    expect(poor.ok === false && poor.error).toBe('insufficient-resources');
  });

  it('Cardápio abre slot (e o save aceita), Fogão acelera os pratos, Linhas e Salão entram na config', () => {
    let s = act(rich(), { type: 'buyUpgrade', upgradeId: 'cardapio' }).state;
    expect(s.menu).toEqual([null, null, null]);
    const loaded = deserialize(serialize(s, 1));
    expect(loaded.ok && loaded.save.state.menu).toHaveLength(3);
    s = act(s, { type: 'buyUpgrade', upgradeId: 'fogao' }).state;
    expect(s.kitchen.timeMultiplier).toBeCloseTo(0.85);
    s = act(s, { type: 'buyUpgrade', upgradeId: 'fogao' }).state;
    expect(s.kitchen.timeMultiplier).toBeCloseTo(0.85 ** 2);
    s = act(s, { type: 'buyUpgrade', upgradeId: 'linhas' }).state;
    expect(effectiveConfig(SIMULATION, s).cooking.lines).toBe(2);
    expect(effectiveConfig(SIMULATION, s).cooking.drinkLines).toBe(1);
    s = act(s, { type: 'buyUpgrade', upgradeId: 'salao' }).state;
    expect(capacity(SIMULATION.customers, s.upgrades, SIMULATION.upgrades)).toBe(4);
  });

  it('Reforço reduz o dano que chega à taverna', () => {
    // Mesma semente com e sem Reforço: o golpe (já com a variação de ±15%) chega 10% menor.
    const night = (withUpgrade: boolean) => {
      const base = rich();
      let s = withUpgrade ? act(base, { type: 'buyUpgrade', upgradeId: 'reforco' }).state : base;
      s = { ...s, isPaused: false, defense: { ...s.defense, nextWave: [{ enemyId: 'esqueleto', rarity: 'comum' }] } };
      s = act(s, { type: 'skipToNight' }).state;
      for (let i = 0; i < 36; i++) s = step(s, 0.1, SIMULATION);
      return 400 - s.defense.tavernHp;
    };
    const plain = night(false);
    expect(plain).toBeGreaterThan(0);
    expect(night(true)).toBeCloseTo(plain * 0.9);
  });

  it('selectUpgrades mostra nível, custo e bloqueio', () => {
    const v = selectUpgrades(rich(45), SIMULATION);
    expect(v.find((u) => u.id === 'muralhas')).toMatchObject({ level: 0, cost: 40, canBuy: true, blocker: null });
    expect(v.find((u) => u.id === 'cardapio')).toMatchObject({ cost: 60, canBuy: false, blocker: 'gold' });
  });
});

describe('reparo e penalidade', () => {
  it('o HP oferecido é o que falta na barra, com o HP já arredondado', () => {
    const offer = (hp: number) => {
      const s = rich(1000);
      s.defense.tavernHp = hp;
      const v = selectDefense(s, SIMULATION);
      return [v.tavernHp, v.repair.at(-1)!.amount, v.repair.at(-1)!.blocker];
    };
    expect(offer(382.4)).toEqual([383, 17, null]);
    expect(offer(399.5)).toEqual([400, 0, 'full']);
  });

  it('preço por HP sobe com o estrago; 25% e tudo', () => {
    const s = rich(100);
    s.defense.tavernHp = 300;
    expect(repairCost(s.defense, 100, SIMULATION.tavern)).toBe(19);
    const v = selectDefense(s, SIMULATION);
    expect(v.repair.map((r) => [r.amount, r.cost, r.canRepair])).toEqual([
      [100, 19, true],
      [100, 19, true],
    ]);
    const r = act(s, { type: 'repairTavern', fraction: 0.25 });
    expect(r.state.defense.tavernHp).toBe(400);
    expect(r.state.resources.gold).toBe(81);
    const full = act(r.state, { type: 'repairTavern', fraction: 1 });
    expect(full.ok === false && full.error).toBe('nothing-to-repair');

    const wrecked = rich(1000);
    wrecked.defense.tavernHp = 100;
    // 25% = 100 HP a 0,15 × 1,75; tudo = a soma dos três passos de 25% (27 + 23 + 19).
    expect(selectDefense(wrecked, SIMULATION).repair.map((o) => [o.amount, o.cost])).toEqual([
      [100, 27],
      [300, 69],
    ]);
    // "Reparar tudo" custa o mesmo que repetir o passo de 25%, também do zero e com HP máximo quebrado.
    for (const [tavernHp, tavernMaxHp] of [
      [0, 400],
      [37, 450],
    ] as const) {
      const start = rich(1000);
      start.defense = { ...start.defense, tavernHp, tavernMaxHp };
      const all = act(start, { type: 'repairTavern', fraction: 1 }).state;
      let parts = start;
      while (parts.defense.tavernHp < tavernMaxHp) parts = act(parts, { type: 'repairTavern', fraction: 0.25 }).state;
      expect(all.defense.tavernHp).toBe(tavernMaxHp);
      expect(all.resources.gold).toBe(parts.resources.gold);
    }
    expect(repairCost({ tavernHp: 0, tavernMaxHp: 400 }, 400, SIMULATION.tavern)).toBe(99);
    const night = act(
      { ...wrecked, clock: { ...wrecked.clock, phase: 'night' } },
      { type: 'repairTavern', fraction: 1 },
    );
    expect(night.ok === false && night.error).toBe('not-day');
  });

  it('taverna danificada vende por menos e atrai menos heróis', () => {
    const s = rich(0);
    s.defense.tavernHp = 200;
    expect(damagePenalty(s.defense, SIMULATION.tavern)).toBeCloseTo(0.75);
    expect(effectiveConfig(SIMULATION, s).heroes.arrivalChance).toBeCloseTo(0.375);
    expect(selectDefense(s, SIMULATION).penalty).toBeCloseTo(0.25);
    // Cliente que termina de comer paga 75% (arredondado).
    let g: GameState = {
      ...s,
      isPaused: false,
      tavern: {
        nextCustomerIn: 99,
        nextTicket: 2,
        diners: [
          {
            items: [{ itemId: 'bife_temperado', rarity: 'comum', price: 8 }],
            price: 8,
            status: 'eating',
            ticket: 1,
            remaining: 0.05,
          },
        ],
      },
    };
    g = step(g, 0.1, SIMULATION);
    expect(g.resources.gold).toBe(6);
    expect(g.stats).toMatchObject({ goldEarned: 6, totalGold: 6 });
  });
});

describe('partida', () => {
  it('ouro total soma todas as fontes; pontuação = noites×100 + inimigos×10 + ouro÷10 + chefes×150 + níveis×10', () => {
    let s: GameState = { ...rich(0), isPaused: false };
    s.heroes.guaranteedDone = true;
    s.inventory = addItem(s.inventory, 'bife_temperado', 'comum', 2, SIMULATION.inventory).inventory;
    s = act(s, { type: 'skipToNight' }).state;
    // Sem heróis a onda não cai: a Noite vai até o teto de 45s.
    for (let i = 0; i < 910; i++) s = step(s, 0.1, SIMULATION);
    // Sem heróis: a noite 1 não dá ouro, mas conta como sobrevivida.
    expect(s.defense.nightsSurvived).toBe(1);
    const summary = selectRunSummary(
      {
        ...s,
        stats: {
          ...s.stats,
          totalGold: 123,
          enemiesDefeated: 4,
          bossesDefeated: 1,
          customersServed: 7,
          heroesRecruited: 2,
        },
      },
      SIMULATION,
    );
    expect(summary).toEqual({
      nightsSurvived: 1,
      enemiesDefeated: 4,
      bossesDefeated: 1,
      teamLevels: 0,
      totalGold: 123,
      customersServed: 7,
      heroesRecruited: 2,
      score: 100 + 40 + 12 + 150,
      // ⌊√(302 ÷ 50)⌋ = 2
      prestigeGained: 2,
      prestigeBalance: 0,
      scoreRules: SIMULATION.score,
      prestigeRules: SIMULATION.prestige,
    });
  });

  it('migra save da v0.2.4 (schema 6): upgrades zerados, ouro total = vendas, recrutas = equipe', () => {
    const st = createInitialState();
    st.stats.goldEarned = 55;
    st.heroes.team = [
      {
        id: 1,
        classId: 'druida',
        gender: 'f',
        name: 'Hilda',
        rarity: 'comum',
        potential: {},
        level: 1,
        xp: 0,
        talents: [],
        equipment: { arma: null, armadura: null, acessorio: null },
        hungry: false,
        dead: false,
        mealCredit: false,
      },
    ];
    const old = JSON.parse(serialize(st, 1));
    old.schemaVersion = 6;
    old.state.schemaVersion = 6;
    delete old.state.upgrades;
    for (const k of ['totalGold', 'enemiesDefeated', 'heroesRecruited']) delete old.state.stats[k];
    const r = migrate(old);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.save.state.upgrades).toEqual({
      muralhas: 0,
      reforco: 0,
      cardapio: 0,
      fogao: 0,
      linhas: 0,
      salao: 0,
      despensa: 0,
    });
    expect(r.save.state.staff).toEqual({ waiters: 0 });
    expect(r.save.state.stats).toMatchObject({ totalGold: 55, enemiesDefeated: 0, heroesRecruited: 1 });
  });
});

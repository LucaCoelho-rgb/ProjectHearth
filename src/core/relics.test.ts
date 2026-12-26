import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import { applyAction } from './actions';
import { endCombat, startCombat } from './combat';
import { gainXp, makeHero } from './heroes';
import { heroStats } from './heroes/stats';
import { createMeta, type MetaState } from './meta';
import { nextRelicCost, relicBonus, relicConfig } from './relics';
import { selectMenu, selectRelics } from './selectors';
import { createInitialState } from './state';
import { fixedRng } from './test-utils';
import { penalizedPrice, repairCost } from './upgrades';
import { gearDropChance } from './equipment';
import { rollStatPotential } from './heroes/potential';

const metaWith = (relics: Record<string, number>, prestigePoints = 0): MetaState => ({
  ...createMeta(),
  prestigePoints,
  relics,
});

describe('relíquias: custo e compra', () => {
  it('custo do nível N = base × N; nada depois do máximo', () => {
    const def = SIMULATION.relics.estandarte_antigo;
    expect(nextRelicCost(def, 0)).toBe(5);
    expect(nextRelicCost(def, 2)).toBe(15);
    expect(nextRelicCost(def, 5)).toBeNull();
  });

  it('compra com a run ainda não jogada: desconta PP, sobe o nível e já aplica o começo de run', () => {
    const s = createInitialState(42, metaWith({}, 10));
    const r = applyAction(s, { type: 'buyRelic', relicId: 'cofre_herdado' }, SIMULATION);
    expect(r.ok).toBe(true);
    expect(r.state.meta.prestigePoints).toBe(8);
    expect(r.state.meta.relics).toEqual({ cofre_herdado: 1 });
    expect(r.state.resources.gold).toBe(s.resources.gold + 25);
    // Mesma semente: o começo da run não muda.
    expect(r.state.runSeed).toBe(s.runSeed);
    expect(r.state.defense.nextWave).toEqual(s.defense.nextWave);
    const bau = applyAction(r.state, { type: 'buyRelic', relicId: 'bau_sem_fundo' }, SIMULATION).state;
    expect(bau.inventory).toHaveLength(s.inventory.length + 4);
    expect(bau.resources.gold).toBe(s.resources.gold + 25);
  });

  it('recusa sem PP, no máximo, com a run em andamento ou depois da derrota', () => {
    const s = createInitialState(1, metaWith({ tomo_veterano: 5 }, 2));
    const poor = applyAction(s, { type: 'buyRelic', relicId: 'estandarte_antigo' }, SIMULATION);
    expect(poor.ok === false && poor.error).toBe('insufficient-prestige');
    const max = applyAction(s, { type: 'buyRelic', relicId: 'tomo_veterano' }, SIMULATION);
    expect(max.ok === false && max.error).toBe('max-level');
    const playing = applyAction(
      { ...s, elapsedSeconds: 3 },
      { type: 'buyRelic', relicId: 'bau_sem_fundo' },
      SIMULATION,
    );
    expect(playing.ok === false && playing.error).toBe('run-in-progress');
    const lost = { ...s, defense: { ...s.defense, defeated: true } };
    expect(applyAction(lost, { type: 'buyRelic', relicId: 'bau_sem_fundo' }, SIMULATION).ok).toBe(false);
  });

  it('nova partida mantém as relíquias e aplica o começo de run', () => {
    const s = createInitialState(1, metaWith({ cofre_herdado: 2, bau_sem_fundo: 1 }));
    s.elapsedSeconds = 30;
    const next = applyAction(s, { type: 'newRun' }, SIMULATION).state;
    expect(next.meta.relics).toEqual({ cofre_herdado: 2, bau_sem_fundo: 1 });
    expect(next.resources.gold).toBe(createInitialState().resources.gold + 50);
    expect(next.inventory).toHaveLength(createInitialState().inventory.length + 4);
  });
});

describe('relíquias: efeitos de ritmo', () => {
  it('relicBonus soma perLevel × nível por efeito', () => {
    expect(relicBonus({ tomo_veterano: 3 }, SIMULATION.relics, 'xp')).toBeCloseTo(0.3);
    expect(relicBonus({}, SIMULATION.relics, 'xp')).toBe(0);
  });

  it('configuração idempotente e sem relíquias igual aos dados', () => {
    const none = relicConfig(SIMULATION, {});
    expect(none.leveling.xpMultiplier).toBe(1);
    expect(none.heroes.relicStatPercent).toBe(0);
    expect(none.tavern.saleMultiplier).toBe(1);
    const once = relicConfig(SIMULATION, { bolsa_mercador: 2 });
    expect(relicConfig(once, { bolsa_mercador: 2 }).tavern.saleMultiplier).toBeCloseTo(1.2);
    expect(relicConfig(SIMULATION, { bolsa_mercador: 2 })).toBe(once);
  });

  it('Tomo do Veterano: +10% de XP por nível', () => {
    const hero = makeHero(1, 'barbaro', 'comum', fixedRng(0.1), SIMULATION);
    const config = relicConfig(SIMULATION, { tomo_veterano: 2 });
    expect(gainXp(hero, 10, config.leveling).xp).toBe(12);
  });

  it('Estandarte Antigo: +8% de Força, Constituição e Agilidade por nível (fonte relíquias)', () => {
    const hero = makeHero(1, 'paladino', 'comum', fixedRng(0.1), SIMULATION);
    const base = heroStats(hero, SIMULATION);
    const boosted = heroStats(hero, relicConfig(SIMULATION, { estandarte_antigo: 2 }));
    expect(boosted.hp).toBe(Math.round(base.hp * 1.16));
    // DEF é arredondada no cálculo: só confere que subiu.
    expect(boosted.defense).toBeGreaterThan(base.defense);
    expect(boosted.speed).toBe(base.speed);
  });

  it('o relatório da noite e o cardápio mostram os números com as relíquias', () => {
    const relics = { tomo_veterano: 1, bolsa_mercador: 2 };
    const config = relicConfig(SIMULATION, relics);
    const s = createInitialState(1, metaWith(relics, 0));
    s.heroes.team = [makeHero(1, 'barbaro', 'comum', fixedRng(0.1), SIMULATION)];
    const night = startCombat(s, config);
    night.defense.combat = { ...night.defense.combat!, xp: 10 };
    const dawn = endCombat(night, config, fixedRng(0.5));
    expect(dawn.defense.lastReport!.xp).toBe(11);
    expect(dawn.heroes.team[0]!.xp).toBe(11);

    s.menu = [{ recipeId: 'bife_temperado', prices: {} }, null];
    const price = (c: typeof config) => selectMenu(s, c).slots[0]!.prices[0]!.received;
    expect(price(config)).toBe(penalizedPrice(price(SIMULATION), s.defense, config.tavern));
    expect(price(config)).toBeGreaterThan(price(SIMULATION));
  });

  it('Bolsa do Mercador: +10% no ouro das vendas por nível', () => {
    const d = createInitialState().defense;
    expect(penalizedPrice(20, d, relicConfig(SIMULATION, { bolsa_mercador: 2 }).tavern)).toBe(24);
    expect(penalizedPrice(20, d, SIMULATION.tavern)).toBe(20);
    // Com a fração: Cerveja a 3g e a 4g não rendem igual.
    const bag3 = relicConfig(SIMULATION, { bolsa_mercador: 3 }).tavern;
    expect([3, 4].map((p) => penalizedPrice(p, d, bag3))).toEqual([3.9, 5.2]);
    const ruined = { ...d, tavernHp: 0 };
    expect([3, 4].map((p) => penalizedPrice(p, ruined, SIMULATION.tavern))).toEqual([1.5, 2]);
  });
});

describe('tela de Prestígio', () => {
  it('lista as relíquias com nível e custo; compra só com a run não jogada e PP suficiente', () => {
    const s = createInitialState(1, metaWith({ bau_sem_fundo: 1 }, 4));
    const view = selectRelics(s, SIMULATION);
    expect(view.shopOpen).toBe(true);
    expect(view.relics.find((r) => r.id === 'bau_sem_fundo')).toMatchObject({ level: 1, nextCost: 4, canBuy: true });
    expect(view.relics.find((r) => r.id === 'estandarte_antigo')).toMatchObject({ nextCost: 5, canBuy: false });
    const playing = selectRelics({ ...s, elapsedSeconds: 5 }, SIMULATION);
    expect(playing.shopOpen).toBe(false);
    expect(playing.relics.every((r) => !r.canBuy)).toBe(true);
  });
});

describe('relíquias de mecânica', () => {
  it('Pé de Coelho: +20% na chance de drop por nível; chefe continua sempre', () => {
    const rules = relicConfig(SIMULATION, { pe_de_coelho: 2 }).gearRules;
    const base = gearDropChance({ cost: 3, boss: false }, SIMULATION.gearRules);
    expect(gearDropChance({ cost: 3, boss: false }, rules)).toBeCloseTo(base * 1.4);
    expect(gearDropChance({ cost: 10, boss: true }, rules)).toBe(1);
  });

  it('Sangue Nobre: o lado negativo do Potencial encolhe 9 pontos por nível (nota usa a faixa cheia)', () => {
    const p = relicConfig(SIMULATION, { sangue_nobre: 2 }).potential;
    expect(p.negativeRange).toBeCloseTo(0.27);
    expect(p.range).toBe(SIMULATION.potential.range);
    // Sorteio negativo no fundo (rng 0 = negativo, depois 1 = fundo da faixa).
    expect(rollStatPotential(fixedRng(0, 0.999999), p)).toBeCloseTo(-0.27, 4);
    expect(
      rollStatPotential(fixedRng(0, 0.999999), relicConfig(SIMULATION, { sangue_nobre: 4 }).potential),
    ).toBeCloseTo(-0.09, 4);
  });

  it('Martelo do Mestre de Obras: −15% no custo do reparo por nível', () => {
    const d = { tavernHp: 0, tavernMaxHp: 400 };
    const base = repairCost(d, 100, SIMULATION.tavern);
    expect(repairCost(d, 100, relicConfig(SIMULATION, { martelo_mestre: 3 }).tavern)).toBe(
      Math.ceil(base * 0.55 - 1e-9),
    );
  });
});

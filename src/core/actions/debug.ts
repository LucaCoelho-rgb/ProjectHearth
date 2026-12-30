/**
 * Ferramentas de teste (painel de debug da UI, aberto com `?debug=1`). Mexem no estado como
 * atalhos para testar; o jogo normal não as usa.
 */
import { HERO_STAT_IDS } from '../../data/heroes';
import { RECIPES, type RecipeId } from '../../data/recipes';
import { rollWave } from '../combat/wave';
import { makeHero, namesInUse } from '../heroes';
import { addGear } from '../inventory';
import { createSeededRng } from '../rng';
import type { ActionHandlers } from './types';

export const debugActions = {
  /** Soma ouro (não conta no ouro total da partida). */
  debugAddGold: (state, action) => {
    const amount = Math.max(0, Math.floor(action.amount));
    return {
      ok: true,
      state: {
        ...state,
        resources: { ...state.resources, gold: state.resources.gold + amount },
      },
    };
  },
  /** Aprende todas as receitas. */
  debugUnlockRecipes: (state) => {
    const all = Object.keys(RECIPES) as RecipeId[];
    const knownRecipes = [...state.knownRecipes, ...all.filter((id) => !state.knownRecipes.includes(id))];
    return { ok: true, state: { ...state, knownRecipes } };
  },
  /**
   * Vai para o começo do Dia `night` (a próxima noite será a `night`), como se as noites
   * anteriores tivessem sido vencidas: receitas liberadas até lá e onda nova da noite. Heróis
   * não ganham XP. Só de Dia e para a frente.
   */
  debugJumpToNight: (state, action, config) => {
    const night = Math.floor(action.night);
    if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
    if (night <= state.clock.dayNumber) return { ok: false, error: 'invalid-order', state };
    const nightsSurvived = night - 1;
    const unlocked = config.combat.recipeUnlocks
      .filter((u) => u.night <= nightsSurvived && !state.knownRecipes.includes(u.recipeId))
      .map((u) => u.recipeId);
    const rng = createSeededRng(state.rngSeed);
    const nextWave = rollWave(night, config, rng.next);
    return {
      ok: true,
      state: {
        ...state,
        clock: { phase: 'day', phaseRemaining: config.clock.phases.day.durationSeconds, dayNumber: night },
        knownRecipes: [...state.knownRecipes, ...unlocked],
        defense: { ...state.defense, nightsSurvived, nextWave },
        rngSeed: rng.seed(),
      },
    };
  },
  debugAddPrestige: (state, action) => {
    const amount = Math.max(0, Math.floor(action.amount));
    return {
      ok: true,
      state: { ...state, meta: { ...state.meta, prestigePoints: state.meta.prestigePoints + amount } },
    };
  },
  /** Herói direto na equipe, já alimentado para a 1ª noite. Nota por stat: 0 = −faixa, 0,5 = neutro, 1 = +faixa. */
  debugAddHero: (state, action, config) => {
    if (state.heroes.team.length >= config.heroes.teamLimit) return { ok: false, error: 'team-full', state };
    const rng = createSeededRng(state.rngSeed);
    // Cada stat na própria faixa (velocidade ±15%).
    const toPotential = (score = 0.5, scale = 1) =>
      config.potential.range * scale * (2 * Math.min(1, Math.max(0, score)) - 1);
    const potential = Object.fromEntries(
      HERO_STAT_IDS.filter((st) => config.statRules[st].potential).map((st) => [
        st,
        toPotential(action.potential[st], config.statRules[st].potentialScale),
      ]),
    );
    const hero = {
      ...makeHero(state.heroes.nextId, action.classId, action.rarity, rng.next, config, namesInUse(state.heroes)),
      potential,
      mealCredit: true,
    };
    return {
      ok: true,
      state: {
        ...state,
        heroes: { ...state.heroes, team: [...state.heroes.team, hero], nextId: state.heroes.nextId + 1 },
        rngSeed: rng.seed(),
      },
    };
  },
  debugLevelTeam: (state, action) => {
    const levels = Math.max(0, Math.floor(action.levels));
    const team = state.heroes.team.map((h) => ({ ...h, level: h.level + levels, xp: 0 }));
    return { ok: true, state: { ...state, heroes: { ...state.heroes, team } } };
  },
  debugReviveTeam: (state) => {
    if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
    const team = state.heroes.team.map((h) => (h.dead ? { ...h, dead: false } : h));
    return { ok: true, state: { ...state, heroes: { ...state.heroes, team } } };
  },
  debugSetTavernHp: (state, action) => {
    const fraction = Math.min(1, Math.max(0.1, action.fraction));
    const d = state.defense;
    return { ok: true, state: { ...state, defense: { ...d, tavernHp: d.tavernMaxHp * fraction } } };
  },
  debugAddGear: (state, action) => {
    // Nível inválido (NaN, infinito) quebraria a validação do save.
    const level = Number.isFinite(action.level) ? Math.min(999, Math.max(1, Math.floor(action.level))) : 1;
    const r = addGear(state.inventory, action.gearId, action.rarity, level);
    if (r.added === 0) return { ok: false, error: 'inventory-full', state };
    return { ok: true, state: { ...state, inventory: r.inventory } };
  },
} satisfies Partial<ActionHandlers>;

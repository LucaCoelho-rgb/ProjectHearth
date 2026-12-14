/**
 * Ferramentas de teste (painel de debug da UI, aberto com `?debug=1`). Mexem no estado como
 * atalhos para testar; o jogo normal não as usa.
 */
import { RECIPES, type RecipeId } from '../../data/recipes';
import { rollWave } from '../combat/wave';
import { createSeededRng } from '../rng';
import type { ActionHandlers } from './types';

export const debugActions = {
  /** Soma ouro (também conta no ouro total da partida). */
  debugAddGold: (state, action) => {
    const amount = Math.max(0, Math.floor(action.amount));
    return {
      ok: true,
      state: {
        ...state,
        resources: { ...state.resources, gold: state.resources.gold + amount },
        stats: { ...state.stats, totalGold: state.stats.totalGold + amount },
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
} satisfies Partial<ActionHandlers>;

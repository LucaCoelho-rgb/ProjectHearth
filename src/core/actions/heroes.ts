/** Ações da equipe de heróis: recrutar, dispensar, ordenar e reviver. */
import { reviveCost } from '../combat';
import { recruitFee } from '../heroes';
import type { ActionHandlers } from './types';

export const heroActions = {
  recruitHero: (state, action, config) => {
    const visitor = state.heroes.visitors.find((v) => v.hero.id === action.heroId);
    if (!visitor || visitor.status !== 'ready') return { ok: false, error: 'hero-not-ready', state };
    // Quem pernoita come de noite, mas só pode ser recrutado de Dia.
    if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
    if (state.heroes.team.length >= config.heroes.teamLimit) return { ok: false, error: 'team-full', state };
    const fee = recruitFee(visitor.hero, config);
    if (state.resources.gold < fee) return { ok: false, error: 'insufficient-resources', state };
    return {
      ok: true,
      state: {
        ...state,
        resources: { ...state.resources, gold: state.resources.gold - fee },
        stats: { ...state.stats, heroesRecruited: state.stats.heroesRecruited + 1 },
        heroes: {
          ...state.heroes,
          team: [...state.heroes.team, { ...visitor.hero, mealCredit: true }],
          visitors: state.heroes.visitors.filter((v) => v !== visitor),
        },
      },
    };
  },
  dismissHero: (state, action) => {
    if (!state.heroes.team.some((h) => h.id === action.heroId)) return { ok: false, error: 'unknown-hero', state };
    return {
      ok: true,
      state: { ...state, heroes: { ...state.heroes, team: state.heroes.team.filter((h) => h.id !== action.heroId) } },
    };
  },
  moveHero: (state, action) => {
    const team = state.heroes.team;
    const from = team.findIndex((h) => h.id === action.heroId);
    if (from < 0) return { ok: false, error: 'unknown-hero', state };
    if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
    const to = from + action.direction;
    if (to < 0 || to >= team.length) return { ok: false, error: 'cannot-move', state };
    const next = team.slice();
    [next[from], next[to]] = [next[to]!, next[from]!];
    return { ok: true, state: { ...state, heroes: { ...state.heroes, team: next } } };
  },
  reviveHero: (state, action, config) => {
    const hero = state.heroes.team.find((h) => h.id === action.heroId);
    if (!hero) return { ok: false, error: 'unknown-hero', state };
    if (!hero.dead) return { ok: false, error: 'hero-not-dead', state };
    if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
    const cost = reviveCost(hero.rarity, config);
    if (state.resources.gold < cost) return { ok: false, error: 'insufficient-resources', state };
    return {
      ok: true,
      state: {
        ...state,
        resources: { ...state.resources, gold: state.resources.gold - cost },
        heroes: {
          ...state.heroes,
          team: state.heroes.team.map((h) => (h.id === hero.id ? { ...h, dead: false } : h)),
        },
      },
    };
  },
} satisfies Partial<ActionHandlers>;

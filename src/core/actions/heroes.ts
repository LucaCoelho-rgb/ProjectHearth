/** Ações da equipe de heróis: recrutar, dispensar, ordenar, reviver, talentos e equipamentos. */
import { GEAR_SLOT_IDS } from '../../data/equipment';
import { reviveCost } from '../combat';
import { isGear } from '../equipment';
import { addGear } from '../inventory';
import { recruitFee, type Hero } from '../heroes';
import { learnBlocker, respecCost } from '../talents';
import type { GameState } from '../state';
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
    const hero = state.heroes.team.find((h) => h.id === action.heroId);
    if (!hero) return { ok: false, error: 'unknown-hero', state };
    // Os itens equipados voltam para o estoque; o que não couber se perde.
    let inventory = state.inventory;
    let lost = 0;
    for (const slot of GEAR_SLOT_IDS) {
      const item = hero.equipment[slot];
      if (!item) continue;
      const r = addGear(inventory, item.itemId, item.rarity, item.level);
      inventory = r.inventory;
      lost += r.lost;
    }
    return {
      ok: true,
      state: {
        ...state,
        inventory,
        stats: lost > 0 ? { ...state.stats, itemsLost: state.stats.itemsLost + lost } : state.stats,
        heroes: { ...state.heroes, team: state.heroes.team.filter((h) => h.id !== action.heroId) },
      },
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
  learnTalent: (state, action, config) => {
    const hero = state.heroes.team.find((h) => h.id === action.heroId);
    if (!hero) return { ok: false, error: 'unknown-hero', state };
    if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
    if (learnBlocker(hero, action.talentId, config.talents) !== null) {
      return { ok: false, error: 'talent-unavailable', state };
    }
    return { ok: true, state: updateHero(state, { ...hero, talents: [...hero.talents, action.talentId] }) };
  },
  respecTalents: (state, action, config) => {
    const hero = state.heroes.team.find((h) => h.id === action.heroId);
    if (!hero) return { ok: false, error: 'unknown-hero', state };
    if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
    if (hero.talents.length === 0) return { ok: false, error: 'no-talents', state };
    const cost = respecCost(hero, config.talents);
    if (state.resources.gold < cost) return { ok: false, error: 'insufficient-resources', state };
    const paid = { ...state, resources: { ...state.resources, gold: state.resources.gold - cost } };
    return { ok: true, state: updateHero(paid, { ...hero, talents: [] }) };
  },
  equipItem: (state, action, config) => {
    const hero = state.heroes.team.find((h) => h.id === action.heroId);
    if (!hero) return { ok: false, error: 'unknown-hero', state };
    if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
    const stack = Number.isInteger(action.slotIndex) ? state.inventory[action.slotIndex] : undefined;
    if (!stack) return { ok: false, error: 'empty-slot', state };
    if (!isGear(stack.itemId) || stack.level === undefined) return { ok: false, error: 'not-gear', state };
    const gearSlot = config.gear[stack.itemId].slot;
    const previous = hero.equipment[gearSlot];
    // Troca: o item que estava no herói ocupa o mesmo slot do estoque.
    const inventory = state.inventory.slice();
    inventory[action.slotIndex] = previous
      ? { itemId: previous.itemId, rarity: previous.rarity, quantity: 1, level: previous.level }
      : null;
    const equipment = {
      ...hero.equipment,
      [gearSlot]: { itemId: stack.itemId, rarity: stack.rarity, level: stack.level },
    };
    return { ok: true, state: updateHero({ ...state, inventory }, { ...hero, equipment }) };
  },
  unequipItem: (state, action) => {
    const hero = state.heroes.team.find((h) => h.id === action.heroId);
    if (!hero) return { ok: false, error: 'unknown-hero', state };
    if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
    const item = hero.equipment[action.slot];
    if (!item) return { ok: false, error: 'empty-gear-slot', state };
    const r = addGear(state.inventory, item.itemId, item.rarity, item.level);
    if (r.added === 0) return { ok: false, error: 'inventory-full', state };
    const equipment = { ...hero.equipment, [action.slot]: null };
    return { ok: true, state: updateHero({ ...state, inventory: r.inventory }, { ...hero, equipment }) };
  },
} satisfies Partial<ActionHandlers>;

function updateHero(state: GameState, hero: Hero): GameState {
  return {
    ...state,
    heroes: { ...state.heroes, team: state.heroes.team.map((h) => (h.id === hero.id ? hero : h)) },
  };
}

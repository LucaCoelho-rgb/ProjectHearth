/** Ações da coleta: contratar Caçador/Coletor e escolher a área. */
import { getGeneratorCost, rollActionSeconds } from '../generators';
import { createSeededRng } from '../rng';
import type { GameState } from '../state';
import type { ActionHandlers } from './types';

export const collectionActions = {
  setCollectorArea: (state, action, config) => {
    const gen = state.generators[action.generatorId];
    if (!gen) return { ok: false, error: 'unknown-generator', state };
    if (!config.areas[action.areaId]) return { ok: false, error: 'unknown-area', state };
    if (!Number.isInteger(action.index) || action.index < 0 || action.index >= gen.areas.length) {
      return { ok: false, error: 'unknown-unit', state };
    }
    const areas = gen.areas.slice();
    areas[action.index] = action.areaId;
    return {
      ok: true,
      state: { ...state, generators: { ...state.generators, [action.generatorId]: { ...gen, areas } } },
    };
  },
  setAllCollectorsArea: (state, action, config) => {
    if (!config.areas[action.areaId]) return { ok: false, error: 'unknown-area', state };
    const generators = Object.fromEntries(
      Object.entries(state.generators).map(([id, g]) => [id, { ...g, areas: g.areas.map(() => action.areaId) }]),
    ) as GameState['generators'];
    return { ok: true, state: { ...state, generators, collectionArea: action.areaId } };
  },
  buyGenerator: (state, action, config) => {
    const cfg = config.generators[action.generatorId];
    const current = state.generators[action.generatorId];
    if (!cfg || !current) return { ok: false, error: 'unknown-generator', state };

    const cost = getGeneratorCost(cfg, current.owned);
    if (state.resources[cfg.costResource] < cost) {
      return { ok: false, error: 'insufficient-resources', state };
    }

    // A nova unidade já começa a primeira ação, com duração sorteada.
    const rng = createSeededRng(state.rngSeed);
    const firstTimer = rollActionSeconds(rng.next, cfg);
    return {
      ok: true,
      state: {
        ...state,
        rngSeed: rng.seed(),
        resources: {
          ...state.resources,
          [cfg.costResource]: state.resources[cfg.costResource] - cost,
        },
        generators: {
          ...state.generators,
          [action.generatorId]: {
            ...current,
            owned: current.owned + 1,
            timers: [...current.timers, firstTimer],
            areas: [...current.areas, state.collectionArea],
          },
        },
      },
    };
  },
} satisfies Partial<ActionHandlers>;

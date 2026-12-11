/**
 * Ações (intenções) que a UI dispara contra o core.
 * Ações puras transformam o GameState; efeitos colaterais (save, import) ficam no engine.
 */
import { skipToNight } from './clock';
import { discardFromSlot } from './inventory';
import { getGeneratorCost, rollActionSeconds } from './generators';
import type { SimulationConfig } from './loop';
import { createSeededRng } from './rng';
import { createInitialState, type GameState, type GeneratorId } from './state';

/** Ações puras sobre o estado. */
export type GameAction =
  | { type: 'buyGenerator'; generatorId: GeneratorId }
  | { type: 'setPaused'; paused: boolean }
  | { type: 'skipToNight' }
  /** Descarta `quantity` unidades do slot; sem `quantity`, a pilha inteira. */
  | { type: 'discardSlot'; slotIndex: number; quantity?: number | undefined }
  | { type: 'hardReset' };

/** Comandos com efeito colateral, tratados pelo engine (persistência). */
export type EngineCommand =
  | { type: 'saveNow' }
  | { type: 'exportSave' }
  | { type: 'importSave'; payload: string };

export type ActionErrorCode =
  | 'insufficient-resources'
  | 'unknown-generator'
  | 'not-day'
  | 'empty-slot';

export type ActionResult =
  | { ok: true; state: GameState }
  | { ok: false; error: ActionErrorCode; state: GameState };

export function applyAction(
  state: GameState,
  action: GameAction,
  config: SimulationConfig,
): ActionResult {
  switch (action.type) {
    case 'hardReset': {
      // Nova semente derivada da atual: a nova partida não repete a anterior.
      const rng = createSeededRng(state.rngSeed);
      return { ok: true, state: createInitialState(Math.floor(rng.next() * 2 ** 32)) };
    }

    case 'setPaused':
      return { ok: true, state: { ...state, isPaused: action.paused } };

    case 'skipToNight': {
      const clock = skipToNight(state.clock, config.clock);
      if (!clock) return { ok: false, error: 'not-day', state };
      return { ok: true, state: { ...state, clock } };
    }

    case 'discardSlot': {
      const inventory = discardFromSlot(state.inventory, action.slotIndex, action.quantity);
      if (!inventory) return { ok: false, error: 'empty-slot', state };
      return { ok: true, state: { ...state, inventory } };
    }

    case 'buyGenerator': {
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
            },
          },
        },
      };
    }
  }
}

/**
 * Ações (intenções) que a UI dispara contra o core.
 * Ações puras transformam o GameState; efeitos colaterais (save, import) ficam no engine.
 */
import type { AreaId } from '../data/areas';
import type { RarityId } from '../data/rarities';
import type { RecipeId } from '../data/recipes';
import { skipToDay, skipToNight } from './clock';
import { cancelOrder, orderCook, queueOf, type KitchenQueueId } from './kitchen';
import { waiterCost } from './service';
import { recruitFee } from './heroes';
import { reviveCost } from './combat';
import type { UpgradeId } from '../data/upgrades';
import { applyUpgrade, repairAmount, repairCost, upgradeCost } from './upgrades';
import { onPhaseStart } from './phases';
import { countItem } from './inventory';
import { discardFromSlot } from './inventory';
import { getGeneratorCost, rollActionSeconds } from './generators';
import type { SimulationConfig } from './loop';
import { createSeededRng } from './rng';
import { createInitialState, type GameState, type GeneratorId } from './state';

/** Ações puras sobre o estado. */
export type GameAction =
  | { type: 'buyGenerator'; generatorId: GeneratorId }
  /** Muda a área de uma unidade de coleta. */
  | { type: 'setCollectorArea'; generatorId: GeneratorId; index: number; areaId: AreaId }
  /** "Enviar todos para…": muda a área de todas as unidades e das próximas contratadas. */
  | { type: 'setAllCollectorsArea'; areaId: AreaId }
  | { type: 'setPaused'; paused: boolean }
  | { type: 'skipToNight' }
  /** Pula para o amanhecer; só à Noite e com a onda toda derrotada. */
  | { type: 'skipToDay' }
  /** Descarta `quantity` unidades do slot; sem `quantity`, a pilha inteira. */
  | { type: 'discardSlot'; slotIndex: number; quantity?: number | undefined }
  /** Pede `times` pratos (padrão 1): consome os ingredientes agora e põe na fila da cozinha. */
  | { type: 'cook'; recipeId: RecipeId; rarity: RarityId; times?: number | undefined }
  /** Cancela o pedido na posição `index` da fila e devolve os ingredientes. */
  | { type: 'cancelCook'; index: number; queue?: KitchenQueueId | undefined }
  /** Contrata um Garçom (+1 atendente). */
  | { type: 'hireWaiter' }
  /** Recruta o herói visitante `heroId` (precisa estar pronto, com vaga e taxa paga). */
  | { type: 'recruitHero'; heroId: number }
  /** Dispensa um herói da equipe. */
  | { type: 'dismissHero'; heroId: number }
  /** Move o herói uma posição na equipe (−1 = acima, 1 = abaixo), só de Dia. A ordem define o tank. */
  | { type: 'moveHero'; heroId: number; direction: -1 | 1 }
  /** Revive com ouro um herói caído em combate (só de Dia). */
  | { type: 'reviveHero'; heroId: number }
  /** Compra o próximo nível de um upgrade da taverna (só de Dia). */
  | { type: 'buyUpgrade'; upgradeId: UpgradeId }
  /** Repara a taverna em `fraction` do HP máximo (1 = tudo), só de Dia. */
  | { type: 'repairTavern'; fraction: number }
  /** Põe uma receita conhecida num slot do cardápio (ou esvazia com `null`). */
  | { type: 'setMenuSlot'; slotIndex: number; recipeId: RecipeId | null; section?: KitchenQueueId | undefined }
  /** Ajusta o fator de preço do slot (1 = preço recomendado). */
  | { type: 'setMenuPrice'; slotIndex: number; priceFactor: number; section?: KitchenQueueId | undefined }
  | { type: 'hardReset' };

/** Comandos com efeito colateral, tratados pelo engine (persistência). */
export type EngineCommand = { type: 'saveNow' } | { type: 'exportSave' } | { type: 'importSave'; payload: string };

export type ActionErrorCode =
  | 'insufficient-resources'
  | 'unknown-generator'
  | 'unknown-area'
  | 'unknown-unit'
  | 'not-day'
  | 'enemies-left'
  | 'not-night'
  | 'empty-slot'
  | 'unknown-recipe'
  | 'missing-ingredients'
  | 'queue-full'
  | 'inventory-full'
  | 'invalid-order'
  | 'no-stock'
  | 'hero-not-ready'
  | 'team-full'
  | 'unknown-hero'
  | 'hero-not-dead'
  | 'cannot-move'
  | 'unknown-upgrade'
  | 'max-level'
  | 'nothing-to-repair'
  | 'defeated'
  | 'invalid-menu-slot'
  | 'already-on-menu'
  | 'wrong-section';

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: ActionErrorCode; state: GameState };

export function applyAction(state: GameState, action: GameAction, config: SimulationConfig): ActionResult {
  // Derrota: a partida acabou; só reiniciar (e pausar) continuam valendo.
  if (state.defense.defeated && action.type !== 'hardReset' && action.type !== 'setPaused') {
    return { ok: false, error: 'defeated', state };
  }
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
      // A virada pulada também cobra o upkeep, manda os visitantes embora e começa o combate.
      const rng = createSeededRng(state.rngSeed);
      const next = onPhaseStart({ ...state, clock }, 'night', config, rng.next);
      return { ok: true, state: { ...next, rngSeed: rng.seed() } };
    }

    case 'skipToDay': {
      const clock = skipToDay(state.clock, config.clock);
      const c = state.defense.combat;
      if (!clock || !c) return { ok: false, error: 'not-night', state };
      if (c.enemies.length > 0 || c.pending.length > 0) return { ok: false, error: 'enemies-left', state };
      // Amanhecer na hora: relatório, recompensas e nova onda, como no fim normal da noite.
      const rng = createSeededRng(state.rngSeed);
      const next = onPhaseStart({ ...state, clock }, 'day', config, rng.next);
      return { ok: true, state: { ...next, rngSeed: rng.seed() } };
    }

    case 'discardSlot': {
      const inventory = discardFromSlot(state.inventory, action.slotIndex, action.quantity);
      if (!inventory) return { ok: false, error: 'empty-slot', state };
      return { ok: true, state: { ...state, inventory } };
    }

    case 'cook': {
      if (!state.knownRecipes.includes(action.recipeId)) return { ok: false, error: 'unknown-recipe', state };
      const rng = createSeededRng(state.rngSeed);
      const result = orderCook(
        state.inventory,
        state.kitchen,
        config.recipes[action.recipeId],
        action.rarity,
        action.times ?? 1,
        config,
        rng.next,
      );
      if (!result.ok) return { ok: false, error: result.error, state };
      return {
        ok: true,
        state: { ...state, inventory: result.inventory, kitchen: result.kitchen, rngSeed: rng.seed() },
      };
    }

    case 'cancelCook': {
      const queue = action.queue ?? 'dish';
      if (!queueOf(state.kitchen, queue)[action.index]) return { ok: false, error: 'invalid-order', state };
      const result = cancelOrder(state.inventory, state.kitchen, action.index, config.inventory, queue);
      if (!result) return { ok: false, error: 'inventory-full', state };
      return { ok: true, state: { ...state, inventory: result.inventory, kitchen: result.kitchen } };
    }

    case 'recruitHero': {
      const visitor = state.heroes.visitors.find((v) => v.hero.id === action.heroId);
      if (!visitor || visitor.status !== 'ready') return { ok: false, error: 'hero-not-ready', state };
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
    }

    case 'dismissHero': {
      if (!state.heroes.team.some((h) => h.id === action.heroId)) return { ok: false, error: 'unknown-hero', state };
      return {
        ok: true,
        state: { ...state, heroes: { ...state.heroes, team: state.heroes.team.filter((h) => h.id !== action.heroId) } },
      };
    }

    case 'moveHero': {
      const team = state.heroes.team;
      const from = team.findIndex((h) => h.id === action.heroId);
      if (from < 0) return { ok: false, error: 'unknown-hero', state };
      if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
      const to = from + action.direction;
      if (to < 0 || to >= team.length) return { ok: false, error: 'cannot-move', state };
      const next = team.slice();
      [next[from], next[to]] = [next[to]!, next[from]!];
      return { ok: true, state: { ...state, heroes: { ...state.heroes, team: next } } };
    }

    case 'reviveHero': {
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
    }

    case 'buyUpgrade': {
      const def = config.upgrades[action.upgradeId];
      if (!def) return { ok: false, error: 'unknown-upgrade', state };
      if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
      const cost = upgradeCost(def, state.upgrades[def.id], config.tavern);
      if (cost === null) return { ok: false, error: 'max-level', state };
      if (state.resources.gold < cost) return { ok: false, error: 'insufficient-resources', state };
      const paid = { ...state, resources: { ...state.resources, gold: state.resources.gold - cost } };
      return { ok: true, state: applyUpgrade(paid, def.id, config) };
    }

    case 'repairTavern': {
      if (state.clock.phase !== 'day') return { ok: false, error: 'not-day', state };
      const fraction = Math.min(1, Math.max(0, action.fraction));
      const amount = repairAmount(state.defense, fraction);
      if (!(amount > 1e-9)) return { ok: false, error: 'nothing-to-repair', state };
      const cost = repairCost(state.defense, amount, config.tavern);
      if (state.resources.gold < cost) return { ok: false, error: 'insufficient-resources', state };
      return {
        ok: true,
        state: {
          ...state,
          resources: { ...state.resources, gold: state.resources.gold - cost },
          defense: { ...state.defense, tavernHp: Math.min(state.defense.tavernMaxHp, state.defense.tavernHp + amount) },
        },
      };
    }

    case 'setMenuSlot': {
      const { slotIndex, recipeId } = action;
      const section = action.section ?? 'dish';
      const key = section === 'drink' ? 'drinkMenu' : 'menu';
      if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= state[key].length) {
        return { ok: false, error: 'invalid-menu-slot', state };
      }
      const menu = state[key].slice();
      if (recipeId === null) {
        menu[slotIndex] = null;
        return { ok: true, state: { ...state, [key]: menu } };
      }
      if (!state.knownRecipes.includes(recipeId)) return { ok: false, error: 'unknown-recipe', state };
      if (config.recipes[recipeId].category !== section) return { ok: false, error: 'wrong-section', state };
      if (menu.some((e, i) => i !== slotIndex && e?.recipeId === recipeId)) {
        return { ok: false, error: 'already-on-menu', state };
      }
      const current = menu[slotIndex];
      // Só entra no cardápio prato que já está pronto no estoque. Depois de entrar,
      // continua lá mesmo se o estoque zerar (o cliente só não entra por ele).
      if (current?.recipeId !== recipeId && countItem(state.inventory, config.recipes[recipeId].dishId) === 0) {
        return { ok: false, error: 'no-stock', state };
      }
      menu[slotIndex] = {
        recipeId,
        priceFactor: current?.priceFactor ?? config.menu.priceFactor.default,
      };
      return { ok: true, state: { ...state, [key]: menu } };
    }

    case 'setMenuPrice': {
      const key = action.section === 'drink' ? 'drinkMenu' : 'menu';
      const entry = state[key][action.slotIndex];
      if (!entry) return { ok: false, error: 'invalid-menu-slot', state };
      const menu = state[key].slice();
      menu[action.slotIndex] = { ...entry, priceFactor: clampPriceFactor(action.priceFactor, config) };
      return { ok: true, state: { ...state, [key]: menu } };
    }

    case 'hireWaiter': {
      const cost = waiterCost(config.staff, state.staff.waiters);
      if (state.resources.gold < cost) return { ok: false, error: 'insufficient-resources', state };
      return {
        ok: true,
        state: {
          ...state,
          resources: { ...state.resources, gold: state.resources.gold - cost },
          staff: { ...state.staff, waiters: state.staff.waiters + 1 },
        },
      };
    }

    case 'setCollectorArea': {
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
    }

    case 'setAllCollectorsArea': {
      if (!config.areas[action.areaId]) return { ok: false, error: 'unknown-area', state };
      const generators = Object.fromEntries(
        Object.entries(state.generators).map(([id, g]) => [id, { ...g, areas: g.areas.map(() => action.areaId) }]),
      ) as GameState['generators'];
      return { ok: true, state: { ...state, generators, collectionArea: action.areaId } };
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
              areas: [...current.areas, state.collectionArea],
            },
          },
        },
      };
    }
  }
}

/** Limita o fator ao intervalo e arredonda para o passo (ex.: 1.23 → 1.2). */
export function clampPriceFactor(value: number, config: SimulationConfig): number {
  const { min, max, step } = config.menu.priceFactor;
  if (!Number.isFinite(value)) return config.menu.priceFactor.default;
  const snapped = Math.round(value / step) * step;
  return Math.round(Math.min(max, Math.max(min, snapped)) * 100) / 100;
}

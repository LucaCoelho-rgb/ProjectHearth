/**
 * Migrações do save: cada uma leva um save da versão N para N+1. Depois de migrar,
 * o resultado é validado pelo schema (src/core/save/schema.ts).
 */
import { STARTING_AREA } from '../../data/areas';
import { COMBAT, CUSTOMERS, HEROES, MENU, STARTING_RECIPES } from '../../data/balance';
import { ENEMIES } from '../../data/enemies';
import { createDefense, rollWave } from '../combat';
import { potentialToAttributes, reputationLevels } from './block6';
import { createHeroes, neutralPotential } from '../heroes';
import { HERO_STAT_RULES } from '../../data/heroes';
import { createKitchen } from '../kitchen';
import { createMeta } from '../meta';
import { createSeededRng } from '../rng';
import { SCHEMA_VERSION } from '../state';
import { createMenu, createTavern } from '../tavern';
import { createUpgrades } from '../upgrades';
import { fitToBalance } from './fit';
import { pricesInGold } from './menuPrices';
import { saveFileSchema } from './schema';
import type { LoadResult, SaveFile } from './types';

/**
 * Migrações por versão de origem: cada uma leva um save da versão N para N+1.
 * Não há migração 1 → 2: por decisão do Luca, saves da Fase 1 são descartados
 * (o engine começa uma partida nova sem aviso; o import responde `unsupported-version`).
 * 2 → 3 (Bloco 2): mantém o progresso e acrescenta receitas, cardápio vazio, clientes e
 * contadores de venda. 3 → 4 (v0.2.2): cozinha com fila vazia. 4 → 5 (Bloco 3): heróis.
 * O herói garantido só vem para quem ainda está no Dia 1. 5 → 6 (Bloco 4): taverna com HP
 * cheio, heróis de pé e onda sorteada para a noite atual; quem está no meio da noite
 * termina a noite sem combate. As receitas já conhecidas continuam conhecidas.
 * 6 → 7 (Bloco 5): upgrades no nível 0; ouro total da partida começa no ouro de vendas já
 * registrado, inimigos derrotados em 0 e recrutas igual ao tamanho da equipe.
 * 7 → 8 (v0.2.6): unidades do combate ganham Regeneração e sangramento (vazios).
 * 8 → 9: heróis ganham `mealCredit` (falso). 9 → 10: área de coleta por unidade (Floresta).
 * 10 → 11 (v0.2.9): reputação começa com as vendas a clientes já registradas.
 * 13 → 14 (preparação da Fase 3): heróis perdem `modifiers` (só guardavam a raridade, que
 * agora vem dos dados) e ganham Potencial neutro, nível 1 e XP 0. Os stats não mudam.
 * 14 → 15 (v0.3.0): meta-estado vazio (prestígio 0, sem relíquias, recordes zerados).
 * 16 → 17: visitantes ganham `overnight` (falso): ninguém está pernoitando.
 * 23 → 24 (v0.3.15): relatório da noite com `dawnSurvivors`/`dawnDamage` em 0.
 * 24 → 25 (v0.3.17): combatentes de uma noite em andamento com `potential` null.
 * 25 → 26 (v0.3.18): combatentes de uma noite em andamento com `gear` 0.
 * 26 → 27 (v0.3.19): combatentes de uma noite em andamento com `healCut` null e `summons` 0.
 * 27 → 28 (v0.3.21): preço em % do cardápio vira o preço em ouro que já era cobrado, por raridade.
 */
const MIGRATIONS: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {
  2: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const stats = isRecord(state.stats) ? state.stats : {};
    return {
      ...data,
      schemaVersion: 3,
      state: {
        ...state,
        schemaVersion: 3,
        knownRecipes: [...STARTING_RECIPES],
        menu: createMenu(MENU),
        tavern: createTavern(CUSTOMERS),
        stats: { ...stats, customersPassed: 0, customersServed: 0, goldEarned: 0 },
      },
    };
  },
  3: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const stats = isRecord(state.stats) ? state.stats : {};
    return {
      ...data,
      schemaVersion: 4,
      state: { ...state, schemaVersion: 4, kitchen: createKitchen(), stats: { ...stats, dishesCooked: 0 } },
    };
  },
  4: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const clock = isRecord(state.clock) ? state.clock : {};
    // Quem já passou do Dia 1 não recebe o herói garantido do começo.
    const heroes = { ...createHeroes(HEROES), guaranteedDone: Number(clock.dayNumber) > 1 };
    return { ...data, schemaVersion: 5, state: { ...state, schemaVersion: 5, heroes } };
  },
  5: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const clock = isRecord(state.clock) ? state.clock : {};
    const heroes = isRecord(state.heroes) ? state.heroes : {};
    const night = Number.isInteger(clock.dayNumber) && Number(clock.dayNumber) >= 1 ? Number(clock.dayNumber) : 1;
    const seed = isNonNegativeInt(state.rngSeed) ? state.rngSeed : 0;
    const rng = createSeededRng(seed);
    const defense = createDefense(COMBAT, rollWave(night, { enemies: ENEMIES, combat: COMBAT }, rng.next));
    const withDead = (h: unknown) => (isRecord(h) ? { ...h, dead: false } : h);
    return {
      ...data,
      schemaVersion: 6,
      state: {
        ...state,
        schemaVersion: 6,
        rngSeed: rng.seed(),
        defense,
        heroes: {
          ...heroes,
          team: Array.isArray(heroes.team) ? heroes.team.map(withDead) : heroes.team,
          visitors: Array.isArray(heroes.visitors)
            ? heroes.visitors.map((v) => (isRecord(v) ? { ...v, hero: withDead(v.hero) } : v))
            : heroes.visitors,
        },
      },
    };
  },
  6: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const stats = isRecord(state.stats) ? state.stats : {};
    const heroes = isRecord(state.heroes) ? state.heroes : {};
    return {
      ...data,
      schemaVersion: 7,
      state: {
        ...state,
        schemaVersion: 7,
        upgrades: createUpgrades(),
        stats: {
          ...stats,
          totalGold: isNonNegativeInt(stats.goldEarned) ? stats.goldEarned : 0,
          enemiesDefeated: 0,
          heroesRecruited: Array.isArray(heroes.team) ? heroes.team.length : 0,
        },
      },
    };
  },
  7: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const defense = isRecord(state.defense) ? state.defense : {};
    const combat = isRecord(defense.combat) ? defense.combat : null;
    const withEffects = (list: unknown) =>
      Array.isArray(list) ? list.map((u) => (isRecord(u) ? { ...u, regen: null, bleed: null } : u)) : list;
    return {
      ...data,
      schemaVersion: 8,
      state: {
        ...state,
        schemaVersion: 8,
        defense: combat
          ? {
              ...defense,
              combat: { ...combat, heroes: withEffects(combat.heroes), enemies: withEffects(combat.enemies) },
            }
          : state.defense,
      },
    };
  },
  8: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const heroes = isRecord(state.heroes) ? state.heroes : {};
    const noCredit = (h: unknown) => (isRecord(h) ? { ...h, mealCredit: false } : h);
    return {
      ...data,
      schemaVersion: 9,
      state: {
        ...state,
        schemaVersion: 9,
        heroes: isRecord(state.heroes)
          ? {
              ...heroes,
              team: Array.isArray(heroes.team) ? heroes.team.map(noCredit) : heroes.team,
              visitors: Array.isArray(heroes.visitors)
                ? heroes.visitors.map((v) => (isRecord(v) ? { ...v, hero: noCredit(v.hero) } : v))
                : heroes.visitors,
            }
          : state.heroes,
      },
    };
  },
  9: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const generators = isRecord(state.generators) ? state.generators : {};
    return {
      ...data,
      schemaVersion: 10,
      state: {
        ...state,
        schemaVersion: 10,
        collectionArea: STARTING_AREA,
        generators: Object.fromEntries(
          Object.entries(generators).map(([id, g]) => [
            id,
            isRecord(g) && Array.isArray(g.timers) ? { ...g, areas: g.timers.map(() => STARTING_AREA) } : g,
          ]),
        ),
      },
    };
  },
  10: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const stats = isRecord(state.stats) ? state.stats : {};
    const sales = isNonNegativeInt(stats.customersServed) ? stats.customersServed : 0;
    return { ...data, schemaVersion: 11, state: { ...state, schemaVersion: 11, reputation: { sales } } };
  },
  11: (data) => {
    // v0.2.11: Provocação do Zumbi (`taunt`) nos combatentes de uma noite em andamento.
    const state = isRecord(data.state) ? data.state : {};
    const defense = isRecord(state.defense) ? state.defense : {};
    const combat = isRecord(defense.combat) ? defense.combat : null;
    const withTaunt = (list: unknown) =>
      Array.isArray(list) ? list.map((u) => (isRecord(u) ? { ...u, taunt: null } : u)) : list;
    return {
      ...data,
      schemaVersion: 12,
      state: {
        ...state,
        schemaVersion: 12,
        defense: combat
          ? { ...defense, combat: { ...combat, heroes: withTaunt(combat.heroes), enemies: withTaunt(combat.enemies) } }
          : state.defense,
      },
    };
  },
  12: (data) => {
    // v0.2.12: bebidas, atendimento por senha, Garçons e lotação. O upgrade antigo Garçom
    // (comer mais rápido) vira Garçons contratados, 1 por nível; quem já comia segue comendo.
    const state = isRecord(data.state) ? data.state : {};
    const tavern = isRecord(state.tavern) ? state.tavern : {};
    const kitchen = isRecord(state.kitchen) ? state.kitchen : {};
    const heroes = isRecord(state.heroes) ? state.heroes : {};
    const stats = isRecord(state.stats) ? state.stats : {};
    const { garcom, ...upgrades } = isRecord(state.upgrades) ? state.upgrades : {};
    let ticket = 1;
    const diners = Array.isArray(tavern.diners)
      ? tavern.diners.map((d) => {
          if (!isRecord(d)) return d;
          const { dishId, rarity, price, ...rest } = d;
          return { ...rest, items: [{ itemId: dishId, rarity, price }], price, status: 'eating', ticket: ticket++ };
        })
      : tavern.diners;
    const visitors = Array.isArray(heroes.visitors)
      ? heroes.visitors.map((v) => (isRecord(v) ? { ...v, ticket: 0 } : v))
      : heroes.visitors;
    return {
      ...data,
      schemaVersion: 13,
      state: {
        ...state,
        schemaVersion: 13,
        tavern: { ...tavern, diners, nextTicket: ticket },
        kitchen: { ...kitchen, drinks: [] },
        heroes: { ...heroes, visitors },
        drinkMenu: [null],
        staff: { waiters: isNonNegativeInt(garcom) ? garcom : 0 },
        upgrades: { ...upgrades, linhas: 0, salao: 0 },
        stats: { ...stats, customersTurnedAway: 0 },
      },
    };
  },
  13: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const heroes = isRecord(state.heroes) ? state.heroes : {};
    const upgradeHero = (h: unknown) => {
      if (!isRecord(h)) return h;
      const { modifiers: _modifiers, ...rest } = h;
      return { ...rest, potential: neutralPotential(HERO_STAT_RULES), level: 1, xp: 0 };
    };
    const team = Array.isArray(heroes.team) ? heroes.team.map(upgradeHero) : heroes.team;
    const visitors = Array.isArray(heroes.visitors)
      ? heroes.visitors.map((v) => (isRecord(v) ? { ...v, hero: upgradeHero(v.hero) } : v))
      : heroes.visitors;
    return {
      ...data,
      schemaVersion: 14,
      state: { ...state, schemaVersion: 14, heroes: { ...heroes, team, visitors } },
    };
  },
  14: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    return { ...data, schemaVersion: 15, state: { ...state, schemaVersion: 15, meta: createMeta() } };
  },
  15: (data) => {
    // v0.3.1: XP da noite em andamento e XP/níveis no relatório da última noite.
    const state = isRecord(data.state) ? data.state : {};
    const defense = isRecord(state.defense) ? state.defense : {};
    const combat = isRecord(defense.combat) ? { ...defense.combat, xp: 0 } : defense.combat;
    const lastReport = isRecord(defense.lastReport)
      ? { ...defense.lastReport, xp: 0, levelUps: [] }
      : defense.lastReport;
    return {
      ...data,
      schemaVersion: 16,
      state: {
        ...state,
        schemaVersion: 16,
        defense: isRecord(state.defense) ? { ...defense, combat, lastReport } : state.defense,
      },
    };
  },
  16: (data) => {
    const state = isRecord(data.state) ? data.state : {};
    const heroes = isRecord(state.heroes) ? state.heroes : {};
    const visitors = Array.isArray(heroes.visitors)
      ? heroes.visitors.map((v) => (isRecord(v) ? { ...v, overnight: false } : v))
      : heroes.visitors;
    return {
      ...data,
      schemaVersion: 17,
      state: {
        ...state,
        schemaVersion: 17,
        heroes: isRecord(state.heroes) ? { ...heroes, visitors } : state.heroes,
      },
    };
  },
  17: (data) => {
    // v0.3.5: árvore de talentos. Heróis sem talentos; combatentes de uma noite em andamento
    // sem talentos, sem Imortal usado, sem invulnerabilidade e sem Definhar.
    const state = isRecord(data.state) ? data.state : {};
    const heroes = isRecord(state.heroes) ? state.heroes : {};
    const defense = isRecord(state.defense) ? state.defense : {};
    const combat = isRecord(defense.combat) ? defense.combat : null;
    const withTalents = (h: unknown) => (isRecord(h) ? { ...h, talents: [] } : h);
    const team = Array.isArray(heroes.team) ? heroes.team.map(withTalents) : heroes.team;
    const visitors = Array.isArray(heroes.visitors)
      ? heroes.visitors.map((v) => (isRecord(v) ? { ...v, hero: withTalents(v.hero) } : v))
      : heroes.visitors;
    const unit = (list: unknown) =>
      Array.isArray(list)
        ? list.map((u) => (isRecord(u) ? { ...u, talents: [], undyingUsed: false, invulnerable: 0, weaken: null } : u))
        : list;
    return {
      ...data,
      schemaVersion: 18,
      state: {
        ...state,
        schemaVersion: 18,
        heroes: isRecord(state.heroes) ? { ...heroes, team, visitors } : state.heroes,
        defense: combat
          ? { ...defense, combat: { ...combat, heroes: unit(combat.heroes), enemies: unit(combat.enemies) } }
          : state.defense,
      },
    };
  },
  18: (data) => {
    // v0.3.7: semente inicial da run. Saves antigos não guardaram a original: usa a atual.
    const state = isRecord(data.state) ? data.state : {};
    return {
      ...data,
      schemaVersion: 19,
      state: { ...state, schemaVersion: 19, runSeed: state.rngSeed },
    };
  },
  19: (data) => {
    // v0.3.8: equipamentos no estoque. Nenhum save antigo tem equipamento: só muda a versão.
    const state = isRecord(data.state) ? data.state : {};
    return { ...data, schemaVersion: 20, state: { ...state, schemaVersion: 20 } };
  },
  20: (data) => {
    // v0.3.9: upgrade Despensa no nível 0 (o estoque continua com os slots da base).
    const state = isRecord(data.state) ? data.state : {};
    const upgrades = isRecord(state.upgrades) ? state.upgrades : {};
    return {
      ...data,
      schemaVersion: 21,
      state: { ...state, schemaVersion: 21, upgrades: { ...upgrades, despensa: 0 } },
    };
  },
  21: (data) => {
    // v0.3.10: heróis (equipe e visitantes) sem nada equipado.
    const state = isRecord(data.state) ? data.state : {};
    const heroes = isRecord(state.heroes) ? state.heroes : {};
    const withGear = (h: unknown) =>
      isRecord(h) ? { ...h, equipment: { arma: null, armadura: null, acessorio: null } } : h;
    const team = Array.isArray(heroes.team) ? heroes.team.map(withGear) : heroes.team;
    const visitors = Array.isArray(heroes.visitors)
      ? heroes.visitors.map((v) => (isRecord(v) ? { ...v, hero: withGear(v.hero) } : v))
      : heroes.visitors;
    return {
      ...data,
      schemaVersion: 22,
      state: {
        ...state,
        schemaVersion: 22,
        heroes: isRecord(state.heroes) ? { ...heroes, team, visitors } : state.heroes,
      },
    };
  },
  22: (data) => {
    // v0.3.11: chefes derrotados começam em 0 (saves antigos não contavam).
    const state = isRecord(data.state) ? data.state : {};
    const stats = isRecord(state.stats) ? { ...state.stats, bossesDefeated: 0 } : state.stats;
    return { ...data, schemaVersion: 23, state: { ...state, schemaVersion: 23, stats } };
  },
  23: (data) => {
    // v0.3.15: relatório da noite ganha os sobreviventes do amanhecer (0 nos saves antigos).
    const state = isRecord(data.state) ? data.state : {};
    const defense = isRecord(state.defense) ? state.defense : null;
    const report = defense && isRecord(defense.lastReport) ? defense.lastReport : null;
    const nextDefense = report
      ? { ...defense, lastReport: { ...report, dawnSurvivors: 0, dawnDamage: 0 } }
      : state.defense;
    return { ...data, schemaVersion: 24, state: { ...state, schemaVersion: 24, defense: nextDefense } };
  },
  // v0.3.17: combatentes de uma noite em andamento ganham a nota de Potencial (null: sem sorteio).
  24: (data) => patchCombatants(data, 25, { potential: null }),
  // v0.3.18: combatentes de uma noite em andamento ganham `gear` 0 (ninguém vestia item).
  25: (data) => patchCombatants(data, 26, { gear: 0 }),
  // v0.3.19: combatentes de uma noite em andamento ganham `healCut` null e `summons` 0 (talentos de vilão).
  26: (data) => patchCombatants(data, 27, { healCut: null, summons: 0 }),
  27: pricesInGold,
  // v0.3.25: combatentes de uma noite em andamento ganham o crítico (sem chance até a próxima noite).
  28: (data) => patchCombatants(data, 29, { critChance: 0, critDamage: 1.5 }),
  29: potentialToAttributes, // v0.3.26: Potencial de HP/ATQ/DEF vira Força e Constituição.
  30: reputationLevels, // v0.3.28: pontos de reputação a partir das vendas; demanda cheia.
};

/** Converte um save de qualquer versão conhecida para a atual. */
export function migrate(data: unknown): LoadResult {
  if (!isRecord(data)) return { ok: false, error: 'invalid-shape' };
  let current = data;
  let version = current.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: 'invalid-shape' };
  }
  if (version > SCHEMA_VERSION) return { ok: false, error: 'unsupported-version' };

  while (version < SCHEMA_VERSION) {
    const migration = MIGRATIONS[version];
    if (!migration) return { ok: false, error: 'unsupported-version' };
    current = migration(current);
    version += 1;
  }

  const parsed = saveFileSchema.safeParse(current);
  if (!parsed.success) return { ok: false, error: 'invalid-shape' };
  const save: SaveFile = { ...parsed.data, state: fitToBalance(parsed.data.state) };
  return { ok: true, save };
}

/** Soma `fields` a cada combatente de uma noite em andamento e sobe o save para `version`. */
function patchCombatants(data: Record<string, unknown>, version: number, fields: Record<string, unknown>) {
  const state = isRecord(data.state) ? data.state : {};
  const defense = isRecord(state.defense) ? state.defense : null;
  const combat = defense && isRecord(defense.combat) ? defense.combat : null;
  const unit = (list: unknown) =>
    Array.isArray(list) ? list.map((u) => (isRecord(u) ? { ...u, ...fields } : u)) : list;
  const nextDefense = combat
    ? { ...defense, combat: { ...combat, heroes: unit(combat.heroes), enemies: unit(combat.enemies) } }
    : state.defense;
  return { ...data, schemaVersion: version, state: { ...state, schemaVersion: version, defense: nextDefense } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

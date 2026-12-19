/**
 * Relíquias (meta-progressão): nível, custo, efeitos e a configuração com eles aplicados.
 * Funções puras. Os dados ficam em src/data/relics.ts.
 *
 * As relíquias só mudam entre as runs (a compra só vale com a run ainda não jogada), então os
 * efeitos de ritmo entram como campos da configuração (`relicConfig`, aplicada no `step`, no
 * `applyAction` e nos seletores) e os de começo de run no `createInitialState`.
 */
import { RELIC_IDS, type RelicDef, type RelicEffect, type RelicId } from '../../data/relics';
import type { SimulationConfig } from '../loop';

export type RelicLevels = Readonly<Record<string, number>>;
export type RelicTables = Readonly<Record<RelicId, RelicDef>>;

/** Nível comprado de uma relíquia (0 se nunca comprada). */
export function relicLevel(relics: RelicLevels, id: RelicId): number {
  return relics[id] ?? 0;
}

/** Custo do próximo nível (baseCost × N), ou null no nível máximo. */
export function nextRelicCost(def: RelicDef, level: number): number | null {
  return level >= def.maxLevel ? null : def.baseCost * (level + 1);
}

/** Soma dos efeitos de um tipo: Σ perLevel × nível das relíquias com esse efeito. */
export function relicBonus(relics: RelicLevels, tables: RelicTables, effect: RelicEffect): number {
  let total = 0;
  for (const id of RELIC_IDS) {
    const def = tables[id];
    if (def.effect === effect) total += def.perLevel * relicLevel(relics, id);
  }
  return total;
}

const cache = new WeakMap<SimulationConfig, Map<string, SimulationConfig>>();

/**
 * Configuração com os efeitos de ritmo das relíquias (XP, stats e Potencial dos heróis, ouro das
 * vendas, drop de equipamento, custo do reparo).
 * Idempotente: os campos são calculados a partir das relíquias, não somados ao valor anterior.
 */
export function relicConfig(config: SimulationConfig, relics: RelicLevels): SimulationConfig {
  const key = RELIC_IDS.map((id) => relicLevel(relics, id)).join(',');
  let byKey = cache.get(config);
  const hit = byKey?.get(key);
  if (hit) return hit;
  const t = config.relics;
  const next: SimulationConfig = {
    ...config,
    leveling: { ...config.leveling, xpMultiplier: 1 + relicBonus(relics, t, 'xp') },
    heroes: { ...config.heroes, relicStatPercent: relicBonus(relics, t, 'heroStats') },
    tavern: {
      ...config.tavern,
      saleMultiplier: 1 + relicBonus(relics, t, 'saleGold'),
      repairMultiplier: Math.max(0, 1 - relicBonus(relics, t, 'repairCost')),
    },
    gearRules: { ...config.gearRules, dropMultiplier: 1 + relicBonus(relics, t, 'gearDrop') },
    potential: {
      ...config.potential,
      negativeRange: Math.max(0, config.potential.range - relicBonus(relics, t, 'potentialFloor')),
    },
  };
  if (!byKey) cache.set(config, (byKey = new Map()));
  byKey.set(key, next);
  return next;
}

/** Defesa inicial, stats de inimigos e sorteio da onda de cada noite. */
import { ENEMY_IDS, type EnemyDef, type EnemyId } from '../../data/enemies';
import type { HeroStats } from '../../data/heroes';
import type { RarityId } from '../../data/rarities';
import { attributeModifiers, rarityModifiers, type PotentialConfig } from '../heroes';
import { computeStatsStaged, statBreakdown, type StatInput, type StatModifier, type StatPotential } from '../stats';
import { LOOP_GUARDS, guardExceeded } from '../guards';
import { pickUniform, type Rng } from '../rng';
import type { CombatConfig, CombatTables, DefenseState, WaveEntry } from './types';

export function createDefense(config: CombatConfig, nextWave: WaveEntry[]): DefenseState {
  return {
    tavernHp: config.tavernMaxHp,
    tavernMaxHp: config.tavernMaxHp,
    nightsSurvived: 0,
    nextWave,
    combat: null,
    lastReport: null,
    defeated: false,
  };
}

/** Raridade do inimigo naquela noite. */
export function enemyRarity(def: EnemyDef, night: number): RarityId {
  return def.upgrade && night >= def.upgrade.night ? def.upgrade.rarity : def.rarity;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Faixa do sorteio de Potencial dos inimigos naquela noite (os tetos crescem com as noites). */
export function enemyPotentialConfig(night: number, combat: Pick<CombatConfig, 'enemyPotential'>): PotentialConfig {
  const p = combat.enemyPotential;
  const positive = p.positiveFullNight > 1 ? clamp01((night - 1) / (p.positiveFullNight - 1)) : 1;
  const fade = p.negativeFadeEnd - p.negativeFadeStart;
  const negative = fade > 0 ? 1 - clamp01((night - p.negativeFadeStart) / fade) : night >= p.negativeFadeEnd ? 0 : 1;
  return {
    range: p.range * positive,
    negativeChance: p.negativeChance,
    positiveExponent: p.positiveExponent,
    negativeRange: p.range * negative,
  };
}

// HP, ATQ e DEF fixos dos itens (Espada) somam depois da escala da noite (B2).
const itemFlat = (m: StatModifier) =>
  m.source.startsWith('equip') && (m.stat === 'hp' || m.stat === 'attack' || m.stat === 'defense');

/**
 * Stats do inimigo: Potencial + base + raridade (mesma tabela dos heróis) + itens vestidos + escala da noite.
 * Força e Constituição dos inimigos ficam em 100 (×1); só os itens vestidos as mudam, com a mesma conta dos heróis.
 */
export function enemyStats(
  enemyId: EnemyId,
  rarity: RarityId,
  night: number,
  tables: Pick<CombatTables, 'enemies' | 'heroRarities' | 'heroes' | 'combat' | 'enemyStatRules'>,
  potential?: StatPotential,
  gearMods: readonly StatModifier[] = [],
): HeroStats {
  const scale = nightScale(night, tables.combat);
  const mods: StatModifier[] = [
    ...rarityModifiers(rarity, { heroRarities: tables.heroRarities, statRules: tables.enemyStatRules }),
    ...gearMods.filter((m) => !itemFlat(m)),
  ];
  if (scale > 0) {
    mods.push({ source: 'noite', stat: 'hp', percent: scale }, { source: 'noite', stat: 'attack', percent: scale });
  }
  const input: StatInput = { base: tables.enemies[enemyId].base, potential, modifiers: mods };
  const attr = (s: 'strength' | 'constitution') => statBreakdown(s, input, tables.enemyStatRules).final;
  const attrMods = attributeModifiers(attr('strength'), attr('constitution'), tables.heroes);
  const stats = computeStatsStaged({ ...input, modifiers: [...attrMods, ...mods] }, tables.enemyStatRules);
  // shortcut: o fixo do item fica fora também dos talentos de vilão que multiplicam stats; rever se algum item precisar.
  for (const m of gearMods) if (itemFlat(m)) stats[m.stat] += Math.round(m.flat ?? 0);
  return stats;
}

/** Σ% da noite: `scalingPerNight` por noite até `lateScaling.fromNight`, depois `lateScaling.perNight`. */
export function nightScale(night: number, combat: Pick<CombatConfig, 'scalingPerNight' | 'lateScaling'>): number {
  const { fromNight, perNight } = combat.lateScaling;
  const early = Math.max(0, Math.min(night, fromNight) - 1);
  return combat.scalingPerNight * early + perNight * Math.max(0, night - fromNight);
}

/** Segundos entre a entrada de um inimigo e a do próximo naquela noite (encolhe com as noites). */
export function spawnInterval(
  night: number,
  combat: Pick<CombatConfig, 'spawnIntervalSeconds' | 'spawnIntervalDecay'>,
): number {
  const { fromNight, perNight, minSeconds } = combat.spawnIntervalDecay;
  const cut = perNight * Math.max(0, night - fromNight);
  return Math.max(Math.min(minSeconds, combat.spawnIntervalSeconds), combat.spawnIntervalSeconds - cut);
}

/** Noite de chefe: `firstBossNight` e depois a cada `bossEvery` noites. */
export function isBossNight(night: number, combat: Pick<CombatConfig, 'firstBossNight' | 'bossEvery'>): boolean {
  if (night < combat.firstBossNight) return false;
  return combat.bossEvery > 0
    ? (night - combat.firstBossNight) % combat.bossEvery === 0
    : night === combat.firstBossNight;
}

/**
 * Sorteia a onda da noite `night`: chefe nas noites de chefe (no fim, ver `isBossNight`) e
 * inimigos liberados até gastar o orçamento. Com uma só opção, não consome RNG.
 */
export function rollWave(night: number, tables: Pick<CombatTables, 'enemies' | 'combat'>, rng: Rng): WaveEntry[] {
  const { waveBudget } = tables.combat;
  const defs = ENEMY_IDS.map((id) => tables.enemies[id]);
  let budget = waveBudget.base + waveBudget.perNight * night;
  if (night > 1 && isBossNight(night - 1, tables.combat)) budget = Math.floor(budget * (1 - waveBudget.afterBossCut));
  const wave: WaveEntry[] = [];
  for (let guard = 0; ; guard++) {
    const options = defs.filter((d) => !d.boss && d.unlockNight <= night && d.cost > 0 && d.cost <= budget);
    if (options.length === 0) break;
    if (guard >= LOOP_GUARDS.waveEntries) {
      guardExceeded('rollWave', LOOP_GUARDS.waveEntries, wave);
      break;
    }
    const def = options.length === 1 ? options[0]! : pickUniform(rng, options);
    wave.push({ enemyId: def.id, rarity: enemyRarity(def, night) });
    budget -= def.cost;
  }
  const boss = bossAt(night, tables);
  if (boss) wave.push({ enemyId: boss.id, rarity: enemyRarity(boss, night) });
  return wave;
}

/**
 * Chefe da noite `night` (null fora das noites de chefe). Um por noite: o mais novo estreia na
 * primeira noite de chefe depois de liberar e, dali em diante, os liberados se revezam
 * (do mais novo para o mais antigo).
 */
export function bossAt(night: number, tables: Pick<CombatTables, 'enemies' | 'combat'>): EnemyDef | null {
  if (!isBossNight(night, tables.combat)) return null;
  const bosses = ENEMY_IDS.map((id) => tables.enemies[id])
    .filter((d) => d.boss && d.unlockNight <= night)
    .sort((a, b) => b.unlockNight - a.unlockNight);
  const newest = bosses[0];
  const { firstBossNight, bossEvery } = tables.combat;
  if (!newest || bossEvery <= 0) return newest ?? null;
  // Primeira noite de chefe em que o mais novo já está liberado.
  const first = firstBossNight + Math.max(0, Math.ceil((newest.unlockNight - firstBossNight) / bossEvery)) * bossEvery;
  return bosses[Math.round((night - first) / bossEvery) % bosses.length]!;
}

/** A onda acabou: há combate e não sobrou inimigo de pé nem por entrar. */
export function waveCleared(combat: { enemies: readonly unknown[]; pending: readonly unknown[] } | null): boolean {
  return combat !== null && combat.enemies.length === 0 && combat.pending.length === 0;
}

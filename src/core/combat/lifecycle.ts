/** Começo e fim da noite: monta o combate, fecha o relatório e calcula custos de reviver. */
import type { RarityId } from '../../data/rarities';
import { heroStats } from '../heroes';
import type { SimulationConfig } from '../loop';
import type { Rng } from '../rng';
import type { GameState } from '../state';
import type { CombatState, CombatTables, Combatant, NightReport } from './types';
import { alive, druidForm, isDruid } from './units';
import { rollWave } from './wave';

/** Monta o combate da noite com a equipe viva e a onda sorteada. */
export function startCombat(s: GameState, config: SimulationConfig): GameState {
  const night = s.clock.dayNumber;
  let uid = 1;
  const heroes: Combatant[] = s.heroes.team
    .filter((h) => !h.dead)
    .map((h) => {
      const st = heroStats(h, config);
      return {
        uid: uid++,
        side: 'hero' as const,
        heroId: h.id,
        classId: h.classId,
        enemyId: null,
        name: h.name,
        rarity: h.rarity,
        maxHp: st.hp,
        hp: st.hp,
        attack: st.attack,
        defense: st.defense,
        speed: st.speed,
        bar: 0,
        charge: 0,
        shield: 0,
        form: null,
        summoned: false,
        regen: null,
        bleed: null,
        taunt: null,
      };
    });
  for (const h of heroes) {
    if (isDruid(h, config)) h.form = druidForm(h, heroes, config);
  }
  const { firstSpawnSeconds, spawnIntervalSeconds } = config.combat;
  const pending = s.defense.nextWave.map((w, i) => ({ ...w, in: firstSpawnSeconds + i * spawnIntervalSeconds }));
  const combat: CombatState = {
    night,
    heroes,
    enemies: [],
    pending,
    nextUid: uid,
    log: [],
    kills: 0,
    gold: 0,
    drops: 0,
    tavernDamage: 0,
  };
  return { ...s, defense: { ...s.defense, combat } };
}

/** Fim da noite (amanhecer): relatório, heróis caídos, bônus de vitória, receitas e nova onda. */
export function endCombat(s: GameState, config: SimulationConfig, rng: Rng): GameState {
  const c = s.defense.combat;
  const nextNight = s.clock.dayNumber;
  const nextWave = rollWave(nextNight, config, rng);
  if (!c) return { ...s, defense: { ...s.defense, nextWave } };

  const won = c.enemies.length === 0 && c.pending.length === 0;
  const bonus = won ? config.combat.victoryGold.base + config.combat.victoryGold.perNight * c.night : 0;
  const fallenIds = new Set(c.heroes.filter((u) => !alive(u)).map((u) => u.heroId));
  const nightsSurvived = s.defense.nightsSurvived + 1;
  const unlocked = config.combat.recipeUnlocks
    .filter((u) => u.night <= nightsSurvived && !s.knownRecipes.includes(u.recipeId))
    .map((u) => u.recipeId);
  const report: NightReport = {
    night: c.night,
    won,
    kills: c.kills,
    gold: c.gold + bonus,
    drops: c.drops,
    tavernDamage: c.tavernDamage,
    fallen: c.heroes.filter((u) => !alive(u)).map((u) => u.name),
    unlocked,
  };
  return {
    ...s,
    resources: { ...s.resources, gold: s.resources.gold + bonus },
    stats: { ...s.stats, totalGold: s.stats.totalGold + bonus },
    knownRecipes: [...s.knownRecipes, ...unlocked],
    heroes: {
      ...s.heroes,
      team: s.heroes.team.map((h) => (fallenIds.has(h.id) ? { ...h, dead: true } : h)),
    },
    defense: { ...s.defense, combat: null, lastReport: report, nightsSurvived, nextWave },
  };
}

/** Custo para reviver um herói caído. */
export function reviveCost(rarity: RarityId, tables: Pick<CombatTables, 'heroRarities'>): number {
  return tables.heroRarities[rarity].reviveCost;
}

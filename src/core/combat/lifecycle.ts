/** Começo e fim da noite: monta o combate, fecha o relatório e calcula custos de reviver. */
import { equipmentCrit } from '../equipment';
import { recordTavernHits } from '../reputation';
import type { RarityId } from '../../data/rarities';
import { gainXp, heroStats, xpGained, type Hero } from '../heroes';
import type { SimulationConfig } from '../loop';
import type { Rng } from '../rng';
import type { GameState } from '../state';
import { tavernDamageFactor } from '../upgrades';
import { EPS } from '../guards';
import type { CombatConfig, CombatState, CombatTables, Combatant, NightReport } from './types';
import { alive, druidForm, isDruid } from './units';
import { villainStatMods } from './villain';
import { enemyStats, rollWave, spawnInterval, waveCleared } from './wave';

/** Chance e dano de crítico pela Agilidade, mais o que os itens somam direto (`bonus`). */
export function critStats(
  agility: number,
  crit: CombatConfig['crit'],
  bonus: { chance: number; damage: number } = { chance: 0, damage: 0 },
): { critChance: number; critDamage: number } {
  return {
    critChance: Math.min(1, crit.baseChance + crit.chancePerAgility * agility + bonus.chance),
    critDamage: crit.baseDamage + crit.damagePerAgility * agility + bonus.damage,
  };
}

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
        talents: [...h.talents],
        undyingUsed: false,
        invulnerable: 0,
        weaken: null,
        healCut: null,
        summons: 0,
        potential: null,
        gear: 0,
        ...critStats(st.agility, config.combat.crit, equipmentCrit(h.equipment, config)),
      };
    });
  for (const h of heroes) {
    if (isDruid(h, config)) h.form = druidForm(h, heroes, config);
  }
  const { firstSpawnSeconds } = config.combat;
  const interval = spawnInterval(night, config.combat);
  const pending = s.defense.nextWave.map((w, i) => ({ ...w, in: firstSpawnSeconds + i * interval }));
  const combat: CombatState = {
    night,
    heroes,
    enemies: [],
    pending,
    nextUid: uid,
    log: [],
    kills: 0,
    gold: 0,
    xp: 0,
    drops: 0,
    tavernDamage: 0,
  };
  return { ...s, defense: { ...s.defense, combat } };
}

/** Fim da noite (amanhecer): relatório, XP e níveis, heróis caídos, bônus de vitória, receitas e nova onda. */
export function endCombat(s: GameState, config: SimulationConfig, rng: Rng): GameState {
  const c = s.defense.combat;
  const nextNight = s.clock.dayNumber;
  const nextWave = rollWave(nextNight, config, rng);
  if (!c) return { ...s, defense: { ...s.defense, nextWave } };

  const won = waveCleared(c);
  const dawn = dawnHits(c, s, config);
  const tavernHp = Math.max(0, s.defense.tavernHp - dawn.damage);
  const bonus = won ? config.combat.victoryGold.base + config.combat.victoryGold.perNight * c.night : 0;
  const fallenIds = new Set(c.heroes.filter((u) => !alive(u)).map((u) => u.heroId));
  const nightsSurvived = s.defense.nightsSurvived + 1;
  const unlocked = config.combat.recipeUnlocks
    .filter((u) => u.night <= nightsSurvived && !s.knownRecipes.includes(u.recipeId))
    .map((u) => u.recipeId);
  // Todo herói que começou a noite ganha o XP inteiro, mesmo se caiu (nível sobe só agora).
  const fought = new Set(c.heroes.map((u) => u.heroId));
  const levelUps: NightReport['levelUps'] = [];
  const team = s.heroes.team.map((h): Hero => {
    const leveled = fought.has(h.id) ? gainXp(h, c.xp, config.leveling) : h;
    if (leveled.level > h.level) levelUps.push({ name: h.name, level: leveled.level });
    return fallenIds.has(h.id) ? { ...leveled, dead: true } : leveled;
  });
  const report: NightReport = {
    night: c.night,
    won,
    kills: c.kills,
    gold: c.gold + bonus,
    xp: xpGained(c.xp, config.leveling),
    levelUps,
    drops: c.drops,
    tavernDamage: c.tavernDamage + dawn.damage,
    dawnSurvivors: dawn.survivors,
    dawnDamage: dawn.damage,
    fallen: c.heroes.filter((u) => !alive(u)).map((u) => u.name),
    unlocked,
  };
  return {
    ...s,
    resources: { ...s.resources, gold: s.resources.gold + bonus },
    stats: { ...s.stats, totalGold: s.stats.totalGold + bonus },
    knownRecipes: [...s.knownRecipes, ...unlocked],
    heroes: { ...s.heroes, team },
    // Cada sobrevivente que bate na taverna no amanhecer é um golpe direto (−reputação).
    reputation: recordTavernHits(s.reputation, dawn.damage > 0 ? dawn.survivors : 0, config.reputation),
    defense: {
      ...s.defense,
      tavernHp,
      defeated: s.defense.defeated || tavernHp <= EPS,
      combat: null,
      lastReport: report,
      nightsSurvived,
      nextWave,
    },
  };
}

/**
 * Amanhecer: cada inimigo que sobrou (vivo em campo ou ainda na fila) bate uma vez na taverna
 * com `dawnSurvivorHit` × ATQ, reduzido pelo Reforço. Devolve quantos sobraram e o dano real.
 */
export function dawnHits(
  c: CombatState,
  s: Pick<GameState, 'upgrades' | 'defense'>,
  config: SimulationConfig,
): { survivors: number; damage: number } {
  const fraction = config.combat.dawnSurvivorHit;
  const living = c.enemies.filter(alive);
  const survivors = living.length + c.pending.length;
  if (!(fraction > 0) || survivors === 0) return { survivors, damage: 0 };
  let attack = 0;
  for (const e of living) attack += e.attack;
  // Quem ficou na fila não sorteou Potencial nem itens, mas já tem os talentos da noite.
  for (const p of c.pending)
    attack += enemyStats(
      p.enemyId,
      p.rarity,
      c.night,
      config,
      undefined,
      villainStatMods(p.enemyId, c.night, config),
    ).attack;
  const raw = attack * fraction * tavernDamageFactor(s.upgrades, config);
  return { survivors, damage: Math.min(s.defense.tavernHp, raw) };
}

/** Custo para reviver um herói caído. */
export function reviveCost(rarity: RarityId, tables: Pick<CombatTables, 'heroRarities'>): number {
  return tables.heroRarities[rarity].reviveCost;
}

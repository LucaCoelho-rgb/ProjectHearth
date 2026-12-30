/** Seletores da defesa: HP e reparo da taverna, próxima onda, combate ao vivo e relatório. */
import type { RarityId } from '../../data/rarities';
import { damageRange, effectiveStats, specialEvery, waveCleared, type Combatant } from '../combat';
import type { Hero } from '../heroes';
import type { SimulationConfig } from '../loop';
import type { GameSnapshot } from '../state';
import { talentBonuses, talentSpecial } from '../talents';
import { damagePenalty, repairAmount, repairCost, tavernDamageFactor } from '../upgrades';
import { formatCombatLog } from './combatLog';

export interface CombatantView {
  uid: number;
  side: 'hero' | 'enemy';
  name: string;
  /** Classe do herói ou nome do inimigo. */
  kind: string;
  rarity: RarityId;
  rarityName: string;
  hp: number;
  maxHp: number;
  shield: number;
  /** Barra de ação de 0 a 1. */
  bar: number;
  alive: boolean;
  /** Forma do Druida ("Urso"/"Tigre"). */
  form: string | null;
  attack: number;
  /** Faixa de dano de um golpe normal (ATQ ±15%), arredondada. */
  attackRange: { min: number; max: number };
  defense: number;
  /** Habilidade especial e carga (null quando não usa carga). `id` = id da habilidade nos dados. */
  special: { id: string; name: string; charge: number; every: number } | null;
  /** Classe do herói ou id do inimigo (para ícones). */
  typeId: string;
  /** Nota do Potencial do inimigo em % (0–100); null nos heróis. Só aparece no modo debug. */
  potential: number | null;
  /** Itens que o inimigo veste (0 a 3); o registro mostra só o ícone. */
  gear: number;
  /** Forma do Druida por id ("urso"/"tigre"). */
  formId: 'urso' | 'tigre' | null;
  /** Segundos restantes de Regeneração (null sem efeito). */
  regenSeconds: number | null;
  /** Segundos restantes de sangramento (null sem efeito). */
  bleedSeconds: number | null;
  /** Segundos restantes da Provocação (Zumbi), ou null. */
  tauntSeconds: number | null;
}

export interface WaveGroupView {
  enemyId: string;
  name: string;
  rarity: RarityId;
  rarityName: string;
  count: number;
  boss: boolean;
}

export interface NightReportView {
  night: number;
  won: boolean;
  kills: number;
  gold: number;
  /** XP que cada herói da noite recebeu. */
  xp: number;
  /** Quem subiu de nível no amanhecer. */
  levelUps: { name: string; level: number }[];
  drops: number;
  tavernDamage: number;
  /** Inimigos que sobraram no amanhecer e o dano que eles causaram (já somado em tavernDamage). */
  dawnSurvivors: number;
  dawnDamage: number;
  fallen: string[];
  unlocked: string[];
}

export interface RepairOptionView {
  /** Fração do HP máximo (1 = tudo). */
  fraction: number;
  amount: number;
  cost: number;
  canRepair: boolean;
  blocker: 'night' | 'gold' | 'full' | null;
}

export interface DefenseView {
  tavernHp: number;
  tavernMaxHp: number;
  /** Botões de reparo. */
  repair: RepairOptionView[];
  /** Queda atual de vendas e chance de herói por dano (0 a 1). */
  penalty: number;
  /** Fração do dano que o Reforço barra (0 a 1). */
  damageReduction: number;
  nightsSurvived: number;
  defeated: boolean;
  /** Número da próxima noite (ou da atual, durante o combate). */
  night: number;
  /** Quem vem na próxima noite, agrupado. */
  nextWave: WaveGroupView[];
  /** Próxima receita liberada por noites sobrevividas. */
  nextUnlock: { night: number; recipeName: string } | null;
  combat: {
    night: number;
    heroes: CombatantView[];
    enemies: CombatantView[];
    /** Inimigos que ainda vão entrar. */
    incoming: number;
    kills: number;
    gold: number;
    /** Todos os inimigos derrotados. */
    won: boolean;
    log: string[];
  } | null;
  lastReport: NightReportView | null;
}

function combatantView(u: Combatant, config: SimulationConfig, team: readonly Hero[] = []): CombatantView {
  let special: CombatantView['special'] = null;
  let kind = '';
  if (u.side === 'hero' && u.classId) {
    const cls = config.classes[u.classId];
    kind = cls.names[team.find((h) => h.id === u.heroId)?.gender ?? 'm'];
    const sp = talentSpecial(cls.special, talentBonuses(u.talents, config.talents));
    const tiger = sp.id === 'forma' && u.form === 'tigre';
    const name = sp.id === 'forma' ? (tiger ? sp.tiger.name : sp.bear.name) : sp.name;
    const id = sp.id === 'forma' ? (tiger ? 'garras' : 'regeneracao') : sp.id;
    special = { id, name, charge: Math.min(u.charge, sp.every), every: sp.every };
  } else if (u.enemyId) {
    const def = config.enemies[u.enemyId];
    kind = def.name;
    if (def.special) {
      const every = specialEvery(u, def.special.every, config);
      special = { id: def.special.id, name: def.special.name, charge: Math.min(u.charge, every), every };
    }
  }
  const eff = effectiveStats(u, config);
  return {
    uid: u.uid,
    side: u.side,
    name: u.name,
    kind,
    rarity: u.rarity,
    rarityName: config.rarities[u.rarity].name,
    hp: Math.ceil(u.hp - 1e-9),
    maxHp: u.maxHp,
    shield: Math.round(u.shield),
    bar: u.bar,
    alive: u.hp > 0,
    form: u.form === 'urso' ? 'Urso' : u.form === 'tigre' ? 'Tigre' : null,
    attack: Math.round(eff.attack),
    attackRange: damageRange(eff.attack, config.combat.variance),
    defense: Math.round(eff.defense),
    special,
    typeId: u.classId ?? u.enemyId ?? '',
    potential: u.potential === null ? null : Math.round(u.potential * 100),
    gear: u.gear,
    formId: u.form === 'urso' || u.form === 'tigre' ? u.form : null,
    regenSeconds: u.regen && u.regen.left > 0 ? Math.ceil(u.regen.left - 1e-9) : null,
    bleedSeconds: u.bleed && u.bleed.left > 0 ? Math.ceil(u.bleed.left - 1e-9) : null,
    tauntSeconds: u.taunt && u.taunt.left > 0 ? Math.ceil(u.taunt.left - 1e-9) : null,
  };
}

/** Linha do registro de combate em português. */

export function selectDefense(state: GameSnapshot, config: SimulationConfig): DefenseView {
  const d = state.defense;
  const groups: WaveGroupView[] = [];
  for (const w of d.nextWave) {
    const def = config.enemies[w.enemyId];
    const g = groups.find((x) => x.name === def.name && x.rarity === w.rarity);
    if (g) g.count += 1;
    else
      groups.push({
        enemyId: w.enemyId,
        name: def.name,
        rarity: w.rarity,
        rarityName: config.rarities[w.rarity].name,
        count: 1,
        boss: def.boss,
      });
  }
  const unlock = config.combat.recipeUnlocks.find(
    (u) => u.night > d.nightsSurvived && !state.knownRecipes.includes(u.recipeId),
  );
  const c = d.combat;
  const r = d.lastReport;
  const isDay = state.clock.phase === 'day';
  const tavernHp = Math.ceil(d.tavernHp - 1e-9);
  return {
    tavernHp,
    tavernMaxHp: d.tavernMaxHp,
    // O HP oferecido parte do HP já arredondado, para nunca prometer mais do que a barra mostra que falta.
    repair: config.tavern.repair.steps.map((fraction) => {
      const amount = repairAmount(d, fraction);
      const cost = repairCost(d, amount, config.tavern);
      const shown = Math.min(Math.ceil(amount - 1e-9), d.tavernMaxHp - tavernHp);
      const blocker = !(shown > 0) ? 'full' : !isDay ? 'night' : state.resources.gold < cost ? 'gold' : null;
      return { fraction, amount: shown, cost, canRepair: blocker === null, blocker };
    }),
    penalty: 1 - damagePenalty(d, config.tavern),
    damageReduction: 1 - tavernDamageFactor(state.upgrades, config),
    nightsSurvived: d.nightsSurvived,
    defeated: d.defeated,
    night: state.clock.dayNumber,
    nextWave: groups,
    nextUnlock: unlock ? { night: unlock.night, recipeName: config.recipes[unlock.recipeId].name } : null,
    combat: c
      ? {
          night: c.night,
          heroes: c.heroes.map((u) => combatantView(u, config, state.heroes.team)),
          enemies: c.enemies.map((u) => combatantView(u, config)),
          incoming: c.pending.length,
          kills: c.kills,
          gold: c.gold,
          won: waveCleared(c),
          log: c.log.map(formatCombatLog),
        }
      : null,
    lastReport: r
      ? {
          night: r.night,
          won: r.won,
          kills: r.kills,
          gold: r.gold,
          xp: r.xp,
          levelUps: r.levelUps.map((u) => ({ ...u })),
          drops: r.drops,
          tavernDamage: Math.round(r.tavernDamage),
          dawnSurvivors: r.dawnSurvivors,
          dawnDamage: Math.round(r.dawnDamage),
          fallen: [...r.fallen],
          unlocked: r.unlocked.map((id) => config.recipes[id].name),
        }
      : null,
  };
}

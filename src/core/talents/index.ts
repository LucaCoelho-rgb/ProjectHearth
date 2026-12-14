/**
 * Árvore de talentos: pontos por nível, fileiras liberadas por pontos no caminho, respec e
 * o resumo dos efeitos que o combate e o cálculo de stats usam. Funções puras.
 * Catálogo em src/data/talents.ts.
 */
import type { HeroClassDef, HeroSpecial } from '../../data/heroes';
import type { TalentDef, TalentEffect, TalentPathDef, TalentRules } from '../../data/talents';
import type { StatModifier } from '../stats';

export interface TalentCatalog {
  list: Record<string, TalentDef>;
  paths: Record<string, TalentPathDef>;
  rules: TalentRules;
}

/** O que um herói precisa ter para a árvore (o herói inteiro serve). */
export interface TalentHolder {
  classId: HeroClassDef['id'];
  level: number;
  talents: readonly string[];
}

/** Nome da fonte dos talentos na ficha de stats. */
export const TALENT_SOURCE = 'talentos';

/** Pontos ganhos pelo nível (1 a cada `levelsPerPoint` níveis). */
export function talentPointsEarned(level: number, rules: TalentRules): number {
  return Math.floor(Math.max(0, level) / rules.levelsPerPoint);
}

export function talentPointsFree(hero: TalentHolder, catalog: TalentCatalog): number {
  return Math.max(0, talentPointsEarned(hero.level, catalog.rules) - hero.talents.length);
}

/** Pontos gastos num caminho. */
export function pointsInPath(hero: TalentHolder, pathId: string, catalog: TalentCatalog): number {
  return hero.talents.filter((id) => catalog.list[id]?.path === pathId).length;
}

/** Pontos gastos no caminho para abrir a fileira. */
export function rowUnlockPoints(row: 1 | 2 | 3, rules: TalentRules): number {
  return rules.rowUnlock[row - 1] ?? 0;
}

export type LearnBlocker = 'unknown' | 'class' | 'learned' | 'points' | 'row';

/** Por que o herói não pode aprender o talento agora (null = pode). */
export function learnBlocker(hero: TalentHolder, talentId: string, catalog: TalentCatalog): LearnBlocker | null {
  const def = catalog.list[talentId];
  if (!def) return 'unknown';
  if (def.classId !== hero.classId) return 'class';
  if (hero.talents.includes(talentId)) return 'learned';
  if (talentPointsFree(hero, catalog) < 1) return 'points';
  if (pointsInPath(hero, def.path, catalog) < rowUnlockPoints(def.row, catalog.rules)) return 'row';
  return null;
}

/** Ouro para refazer os talentos (devolve todos os pontos). */
export function respecCost(hero: TalentHolder, catalog: TalentCatalog): number {
  return hero.talents.length * catalog.rules.respecGoldPerPoint;
}

/** Caminhos da classe, na ordem do catálogo. */
export function classPaths(classId: HeroClassDef['id'], catalog: TalentCatalog): TalentPathDef[] {
  return Object.values(catalog.paths).filter((p) => p.classId === classId);
}

/** Talentos de stat como modificadores % (fonte "talentos"). */
export function talentModifiers(talents: readonly string[], catalog: TalentCatalog): StatModifier[] {
  const mods: StatModifier[] = [];
  for (const id of talents) {
    for (const e of catalog.list[id]?.effects ?? []) {
      if (e.kind === 'stat') mods.push({ source: TALENT_SOURCE, stat: e.stat, percent: e.percent });
    }
  }
  return mods;
}

/** Resumo dos efeitos de combate dos talentos de um herói. */
export interface TalentBonuses {
  special: { every?: number; power?: number; revive?: number; bearPerSecond?: number; tigerBleed?: number };
  bearDefense?: number;
  tigerSpeed?: number;
  fixedForm?: 'urso' | 'tigre';
  bearTaunt: boolean;
  lifesteal: number;
  execute: { below: number; bonus: number }[];
  cleave: number;
  rage: number;
  lowHpGuard: { below: number; reduction: number }[];
  undyingSeconds: number;
  bonusVsBleeding: number;
  healAll: boolean;
  drain: number;
  smiteWhenIdle: number;
  weaken: { reduction: number; seconds: number } | null;
  shadowForm: number;
  tavernGuard: number;
  damageReduction: number;
  shieldHeal: number;
  thorns: number;
  hammer: number;
  /** Nomes dos talentos que geram golpes próprios (para o registro de combate). */
  names: { hammer?: string; shadowForm?: string; smiteWhenIdle?: string; cleave?: string };
  zeal: { perEnemy: number; max: number } | null;
  avenger: { bonus: number; thornsMultiplier: number } | null;
}

const NONE: TalentBonuses = {
  special: {},
  bearTaunt: false,
  lifesteal: 0,
  execute: [],
  cleave: 0,
  rage: 0,
  lowHpGuard: [],
  undyingSeconds: 0,
  bonusVsBleeding: 0,
  healAll: false,
  drain: 0,
  smiteWhenIdle: 0,
  weaken: null,
  shadowForm: 0,
  tavernGuard: 0,
  damageReduction: 0,
  shieldHeal: 0,
  thorns: 0,
  hammer: 0,
  names: {},
  zeal: null,
  avenger: null,
};

function applyEffect(b: TalentBonuses, e: TalentEffect, name: string) {
  switch (e.kind) {
    case 'stat':
      return;
    case 'special': {
      const { kind: _kind, ...nums } = e;
      const every = nums.every !== undefined ? Math.min(nums.every, b.special.every ?? Infinity) : b.special.every;
      b.special = { ...b.special, ...nums, ...(every !== undefined ? { every } : {}) };
      return;
    }
    case 'form':
      if (e.bearDefense !== undefined) b.bearDefense = e.bearDefense;
      if (e.tigerSpeed !== undefined) b.tigerSpeed = e.tigerSpeed;
      return;
    case 'fixedForm':
      b.fixedForm = e.form;
      return;
    case 'bearTaunt':
      b.bearTaunt = true;
      return;
    case 'lifesteal':
      b.lifesteal += e.fraction;
      return;
    case 'execute':
      b.execute = [...b.execute, { below: e.below, bonus: e.bonus }];
      return;
    case 'cleave':
      b.cleave = Math.max(b.cleave, e.fraction);
      b.names = { ...b.names, cleave: name };
      return;
    case 'rage':
      b.rage += e.perTenth;
      return;
    case 'lowHpGuard':
      b.lowHpGuard = [...b.lowHpGuard, { below: e.below, reduction: e.reduction }];
      return;
    case 'undying':
      b.undyingSeconds = Math.max(b.undyingSeconds, e.seconds);
      return;
    case 'bonusVsBleeding':
      b.bonusVsBleeding += e.bonus;
      return;
    case 'healAll':
      b.healAll = true;
      return;
    case 'drain':
      b.drain += e.fraction;
      return;
    case 'smiteWhenIdle':
      b.smiteWhenIdle = Math.max(b.smiteWhenIdle, e.power);
      b.names = { ...b.names, smiteWhenIdle: name };
      return;
    case 'weaken':
      b.weaken = { reduction: e.reduction, seconds: e.seconds };
      return;
    case 'shadowForm':
      b.shadowForm = Math.max(b.shadowForm, e.power);
      b.names = { ...b.names, shadowForm: name };
      return;
    case 'tavernGuard':
      b.tavernGuard += e.reduction;
      return;
    case 'damageReduction':
      b.damageReduction += e.reduction;
      return;
    case 'shieldHeal':
      b.shieldHeal += e.fraction;
      return;
    case 'thorns':
      b.thorns += e.fraction;
      return;
    case 'hammer':
      b.hammer = Math.max(b.hammer, e.power);
      b.names = { ...b.names, hammer: name };
      return;
    case 'zeal':
      b.zeal = { perEnemy: e.perEnemy, max: e.max };
      return;
    case 'avenger':
      b.avenger = { bonus: e.bonus, thornsMultiplier: e.thornsMultiplier };
      return;
  }
}

const cache = new WeakMap<TalentCatalog, Map<string, TalentBonuses>>();

/**
 * Junta os efeitos dos talentos. O combate consulta isso a cada ação, então o resultado
 * fica guardado por catálogo e combinação de talentos.
 */
export function talentBonuses(talents: readonly string[], catalog: TalentCatalog): TalentBonuses {
  if (talents.length === 0) return NONE;
  let byKey = cache.get(catalog);
  if (!byKey) {
    byKey = new Map();
    cache.set(catalog, byKey);
  }
  const key = talents.join(',');
  const hit = byKey.get(key);
  if (hit) return hit;
  const b: TalentBonuses = { ...NONE, special: {}, names: {} };
  for (const id of talents) {
    const def = catalog.list[id];
    for (const e of def?.effects ?? []) applyEffect(b, e, def!.name);
  }
  byKey.set(key, b);
  return b;
}

/** Habilidade da classe com os números trocados pelos talentos. */
export function talentSpecial(special: HeroSpecial, bonuses: TalentBonuses): HeroSpecial {
  const s = bonuses.special;
  if (Object.keys(s).length === 0) return special;
  switch (special.id) {
    case 'golpe':
    case 'escudo':
      return { ...special, every: s.every ?? special.every, power: s.power ?? special.power };
    case 'cura':
      return {
        ...special,
        every: s.every ?? special.every,
        power: s.power ?? special.power,
        revive: s.revive ?? special.revive,
      };
    case 'forma':
      return {
        ...special,
        every: s.every ?? special.every,
        bear: { ...special.bear, perSecond: s.bearPerSecond ?? special.bear.perSecond },
        tiger: { ...special.tiger, bleed: s.tigerBleed ?? special.tiger.bleed },
      };
  }
}

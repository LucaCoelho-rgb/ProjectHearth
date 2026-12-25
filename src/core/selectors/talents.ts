/** Árvore de talentos de um herói da equipe, pronta para o painel de talentos. */
import type { HeroClassId } from '../../data/heroes';
import type { RarityId } from '../../data/rarities';
import type { SimulationConfig } from '../loop';
import type { GameSnapshot } from '../state';
import {
  classPaths,
  learnBlocker,
  pointsInPath,
  respecCost,
  rowUnlockPoints,
  talentPointsEarned,
  talentPointsFree,
  type LearnBlocker,
} from '../talents';

export interface TalentView {
  id: string;
  name: string;
  text: string;
  learned: boolean;
  canLearn: boolean;
  /** Por que não dá para aprender agora (null = dá, ou já aprendido). */
  blocker: Exclude<LearnBlocker, 'unknown' | 'class' | 'learned'> | 'night' | null;
}

export interface TalentRowView {
  row: 1 | 2 | 3;
  /** Pontos no caminho para abrir a fileira. */
  unlockAt: number;
  unlocked: boolean;
  talents: TalentView[];
}

export interface TalentPathView {
  id: string;
  name: string;
  style: string;
  spent: number;
  rows: TalentRowView[];
}

export interface TalentTreeView {
  heroId: number;
  name: string;
  classId: HeroClassId;
  className: string;
  rarity: RarityId;
  level: number;
  pointsEarned: number;
  pointsFree: number;
  /** Nível em que vem o próximo ponto. */
  nextPointLevel: number;
  /** Níveis para ganhar cada ponto. */
  levelsPerPoint: number;
  paths: TalentPathView[];
  respec: { cost: number; costPerPoint: number; canRespec: boolean; blocker: 'night' | 'gold' | 'none-learned' | null };
}

/** Árvore de talentos de um herói da equipe (null se ele não está na equipe). */
export function selectTalentTree(state: GameSnapshot, config: SimulationConfig, heroId: number): TalentTreeView | null {
  const hero = state.heroes.team.find((h) => h.id === heroId);
  if (!hero) return null;
  const catalog = config.talents;
  const day = state.clock.phase === 'day';
  const earned = talentPointsEarned(hero.level, catalog.rules);
  const cost = respecCost(hero, catalog);
  const respecBlocker =
    hero.talents.length === 0 ? 'none-learned' : !day ? 'night' : state.resources.gold < cost ? 'gold' : null;
  return {
    heroId: hero.id,
    name: hero.name,
    classId: hero.classId,
    className: config.classes[hero.classId].names[hero.gender],
    rarity: hero.rarity,
    level: hero.level,
    pointsEarned: earned,
    pointsFree: talentPointsFree(hero, catalog),
    nextPointLevel: (earned + 1) * catalog.rules.levelsPerPoint,
    levelsPerPoint: catalog.rules.levelsPerPoint,
    paths: classPaths(hero.classId, catalog).map((path) => {
      const spent = pointsInPath(hero, path.id, catalog);
      const defs = Object.values(catalog.list).filter((t) => t.path === path.id);
      return {
        id: path.id,
        name: path.name,
        style: path.style,
        spent,
        rows: ([1, 2, 3] as const).map((row) => {
          const unlockAt = rowUnlockPoints(row, catalog.rules);
          return {
            row,
            unlockAt,
            unlocked: spent >= unlockAt,
            talents: defs
              .filter((t) => t.row === row)
              .map((t): TalentView => {
                const learned = hero.talents.includes(t.id);
                const b = learnBlocker(hero, t.id, catalog);
                const blocker =
                  learned || b === 'learned' || b === 'unknown' || b === 'class' ? null : (b ?? (day ? null : 'night'));
                return {
                  id: t.id,
                  name: t.name,
                  text: t.text,
                  learned,
                  canLearn: !learned && blocker === null,
                  blocker,
                };
              }),
          };
        }),
      };
    }),
    respec: {
      cost,
      costPerPoint: catalog.rules.respecGoldPerPoint,
      canRespec: respecBlocker === null,
      blocker: respecBlocker,
    },
  };
}

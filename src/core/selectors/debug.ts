/** Seletores do painel de debug e do relatório para bugs (ferramentas de teste). */
import { GEAR_IDS, type GearId } from '../../data/equipment';
import { HERO_CLASS_IDS, type HeroClassId } from '../../data/heroes';
import { RARITY_IDS, type RarityId } from '../../data/rarities';
import type { SimulationConfig } from '../loop';
import type { GameSnapshot } from '../state';

export interface DebugView {
  /** Semente com que a run começou (a mesma semente repete o começo da partida). */
  runSeed: number;
  dayNumber: number;
  phase: 'Dia' | 'Noite';
  nightsSurvived: number;
  gold: number;
  /** Dá para usar "pular para a noite N" agora (só de Dia, sem derrota). */
  canJump: boolean;
  /** Receitas ainda não aprendidas. */
  missingRecipes: number;
  prestigePoints: number;
  /** HP da taverna em % do máximo. */
  tavernHpPercent: number;
  teamSize: number;
  teamLimit: number;
  deadHeroes: number;
  classes: { id: HeroClassId; name: string }[];
  rarities: { id: RarityId; name: string }[];
  gear: { id: GearId; name: string }[];
}

export function selectDebug(state: GameSnapshot, config: SimulationConfig): DebugView {
  return {
    runSeed: state.runSeed,
    dayNumber: state.clock.dayNumber,
    phase: state.clock.phase === 'day' ? 'Dia' : 'Noite',
    nightsSurvived: state.defense.nightsSurvived,
    gold: Math.floor(state.resources.gold),
    canJump: state.clock.phase === 'day' && !state.defense.defeated,
    missingRecipes: Object.keys(config.recipes).length - state.knownRecipes.length,
    prestigePoints: Math.floor(state.meta.prestigePoints),
    tavernHpPercent: Math.round((state.defense.tavernHp / state.defense.tavernMaxHp) * 100),
    teamSize: state.heroes.team.length,
    teamLimit: config.heroes.teamLimit,
    deadHeroes: state.heroes.team.filter((h) => h.dead).length,
    classes: HERO_CLASS_IDS.map((id) => ({ id, name: config.classes[id].names.m })),
    rarities: RARITY_IDS.map((id) => ({ id, name: config.rarities[id].name })),
    gear: GEAR_IDS.map((id) => ({ id, name: config.items[id].name })),
  };
}

/**
 * Texto do "Copiar relatório": versão, semente, momento da partida, equipe e o save exportado,
 * para colar numa mensagem quando achar um bug.
 */
export function bugReportText(
  state: GameSnapshot,
  config: SimulationConfig,
  info: { version: string; savedAt: string; save: string; note?: string },
): string {
  const d = selectDebug(state, config);
  const team = state.heroes.team
    .map((h) => `${config.classes[h.classId].names[h.gender]} ${config.rarities[h.rarity].name} nv ${h.level}`)
    .join(', ');
  return [
    `Hearth v${info.version} · ${info.savedAt}`,
    `Semente da run: ${d.runSeed}`,
    `${d.phase} ${d.dayNumber} · noites vencidas ${d.nightsSurvived} · ouro ${d.gold} · HP da taverna ${Math.ceil(state.defense.tavernHp)}`,
    `Equipe: ${team || 'ninguém'}`,
    ...(info.note ? [`Nota: ${info.note}`] : []),
    `Save: ${info.save}`,
  ].join('\n');
}

/**
 * Meta-estado: o que sobrevive ao fim da run (HP da taverna em 0). Funções puras.
 *
 * Tudo no GameState fora de `meta` pertence à run e zera numa nova partida. Ao fechar a run
 * (nova partida depois da derrota, ou no meio da run), a pontuação vira Pontos de Prestígio
 * e os recordes são atualizados. O catálogo de relíquias entra na v0.3.13.
 */
import type { GameState } from './state';
import { prestigeForScore, runScore, type PrestigeConfig, type ScoreConfig } from './score';

export interface MetaRecords {
  /** Runs encerradas (derrota ou "Nova partida" depois de jogar). */
  runs: number;
  bestScore: number;
  bestNights: number;
}

export interface MetaState {
  /** Saldo de Pontos de Prestígio. */
  prestigePoints: number;
  /** Nível de cada relíquia desbloqueada, por id (catálogo no Bloco 3). */
  relics: Record<string, number>;
  records: MetaRecords;
}

export function createMeta(): MetaState {
  return { prestigePoints: 0, relics: {}, records: { runs: 0, bestScore: 0, bestNights: 0 } };
}

/** A run teve algum progresso (não conta como run encerrada se nada aconteceu). */
export function runPlayed(state: Pick<GameState, 'elapsedSeconds' | 'defense'>): boolean {
  return state.elapsedSeconds > 0 || state.defense.nightsSurvived > 0;
}

/** Pesos usados para fechar a run. */
export interface CloseRunConfig {
  score: ScoreConfig;
  prestige: PrestigeConfig;
}

/** Meta com o prestígio e os recordes da run que está acabando. */
export function closeRun(state: GameState, config: CloseRunConfig): MetaState {
  const meta = state.meta;
  if (!runPlayed(state)) return meta;
  const r = meta.records;
  const score = runScore(state, config.score);
  return {
    ...meta,
    prestigePoints: meta.prestigePoints + prestigeForScore(score, config.prestige),
    records: {
      runs: r.runs + 1,
      bestScore: Math.max(r.bestScore, score),
      bestNights: Math.max(r.bestNights, state.defense.nightsSurvived),
    },
  };
}

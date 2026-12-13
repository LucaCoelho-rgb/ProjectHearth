/**
 * Meta-estado: o que sobrevive ao fim da run (HP da taverna em 0). Funções puras.
 *
 * Tudo no GameState fora de `meta` pertence à run e zera numa nova partida. Prestígio e
 * relíquias ainda estão vazios: a conversão de pontuação e o catálogo entram no Bloco 3
 * da Fase 3. Recordes já são atualizados ao começar uma run nova depois de jogar.
 */
import type { GameState } from './state';
import { runScore, type ScoreConfig } from './score';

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
export function runPlayed(state: GameState): boolean {
  return state.elapsedSeconds > 0 || state.defense.nightsSurvived > 0;
}

/** Meta com os recordes da run que está acabando. */
export function closeRun(state: GameState, score: ScoreConfig): MetaState {
  const meta = state.meta;
  if (!runPlayed(state)) return meta;
  const r = meta.records;
  return {
    ...meta,
    records: {
      runs: r.runs + 1,
      bestScore: Math.max(r.bestScore, runScore(state, score)),
      bestNights: Math.max(r.bestNights, state.defense.nightsSurvived),
    },
  };
}

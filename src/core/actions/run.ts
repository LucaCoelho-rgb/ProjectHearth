/** Ações do ciclo da partida: reiniciar, pausar e pular de fase. */
import { skipToDay, skipToNight } from '../clock';
import { waveCleared } from '../combat';
import { onPhaseStart } from '../phases';
import { createSeededRng } from '../rng';
import { closeRun } from '../meta';
import { createInitialState } from '../state';
import type { ActionHandlers } from './types';

export const runActions = {
  newRun: (state, action, config) => {
    // Nova semente derivada da atual (a nova partida não repete a anterior), ou a pedida.
    const seed = action.seed ?? Math.floor(createSeededRng(state.rngSeed).next() * 2 ** 32);
    // O estado da run começa do zero; o meta continua, com o prestígio e os recordes da run que
    // acabou (derrota ou "Nova partida" no meio da run, que converte do mesmo jeito).
    return { ok: true, state: createInitialState(seed, closeRun(state, config)) };
  },
  hardReset: (state) => {
    // Nova semente derivada da atual: a nova partida não repete a anterior.
    const rng = createSeededRng(state.rngSeed);
    return { ok: true, state: createInitialState(Math.floor(rng.next() * 2 ** 32)) };
  },
  setPaused: (state, action) => {
    return { ok: true, state: { ...state, isPaused: action.paused } };
  },
  skipToNight: (state, _action, config) => {
    const clock = skipToNight(state.clock, config.clock);
    if (!clock) return { ok: false, error: 'not-day', state };
    // A virada pulada também cobra o upkeep, manda os visitantes embora e começa o combate.
    const rng = createSeededRng(state.rngSeed);
    const next = onPhaseStart({ ...state, clock }, 'night', config, rng.next);
    return { ok: true, state: { ...next, rngSeed: rng.seed() } };
  },
  skipToDay: (state, _action, config) => {
    const clock = skipToDay(state.clock, config.clock);
    const c = state.defense.combat;
    if (!clock || !c) return { ok: false, error: 'not-night', state };
    if (!waveCleared(c)) return { ok: false, error: 'enemies-left', state };
    // Amanhecer na hora: relatório, recompensas e nova onda, como no fim normal da noite.
    const rng = createSeededRng(state.rngSeed);
    const next = onPhaseStart({ ...state, clock }, 'day', config, rng.next);
    return { ok: true, state: { ...next, rngSeed: rng.seed() } };
  },
} satisfies Partial<ActionHandlers>;

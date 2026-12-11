/**
 * O que acontece na virada de fase (também usado por "Pular para a Noite").
 * - Noite: os heróis visitantes vão embora e a equipe paga o upkeep (prato + ouro).
 * - Dia: a fome da noite passa e o relógio de heróis recomeça.
 */
import { applyUpkeep } from './heroes';
import type { SimulationConfig } from './loop';
import type { GameState, PhaseId } from './state';

export function onPhaseStart(s: GameState, phase: PhaseId, config: SimulationConfig): GameState {
  if (phase === 'night') {
    const upkeep = applyUpkeep(s.heroes.team, s.inventory, s.resources.gold, config);
    return {
      ...s,
      inventory: upkeep.inventory,
      resources: { ...s.resources, gold: upkeep.gold },
      heroes: { ...s.heroes, team: upkeep.team, visitors: [] },
    };
  }
  return {
    ...s,
    heroes: {
      ...s.heroes,
      team: s.heroes.team.map((h) => (h.hungry ? { ...h, hungry: false } : h)),
      nextHeroIn: config.heroes.firstArrivalSeconds,
    },
  };
}

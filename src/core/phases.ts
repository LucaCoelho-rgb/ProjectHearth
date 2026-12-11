/**
 * O que acontece na virada de fase (também usado por "Pular para a Noite").
 * - Noite: os heróis visitantes vão embora, a equipe paga o upkeep (prato + ouro) e o
 *   combate começa com a onda sorteada.
 * - Dia: o combate termina (relatório, heróis caídos, recompensas, nova onda), a fome
 *   passa e o relógio de heróis recomeça.
 */
import { endCombat, startCombat } from './combat';
import { applyUpkeep } from './heroes';
import type { SimulationConfig } from './loop';
import type { Rng } from './rng';
import type { GameState, PhaseId } from './state';

export function onPhaseStart(s: GameState, phase: PhaseId, config: SimulationConfig, rng: Rng): GameState {
  if (phase === 'night') {
    const upkeep = applyUpkeep(s.heroes.team, s.inventory, s.resources.gold, config);
    return startCombat(
      {
        ...s,
        inventory: upkeep.inventory,
        resources: { ...s.resources, gold: upkeep.gold },
        heroes: { ...s.heroes, team: upkeep.team, visitors: [] },
      },
      config,
    );
  }
  const ended = endCombat(s, config, rng);
  return {
    ...ended,
    heroes: {
      ...ended.heroes,
      team: ended.heroes.team.map((h) => (h.hungry ? { ...h, hungry: false } : h)),
      nextHeroIn: config.heroes.firstArrivalSeconds,
    },
  };
}

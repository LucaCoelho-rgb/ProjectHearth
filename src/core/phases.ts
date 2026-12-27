/**
 * O que acontece na virada de fase (também usado por "Pular para a Noite").
 * - Noite: os heróis visitantes vão embora (menos os que pernoitam: chegaram tarde ou já receberam o prato), a equipe paga o upkeep (prato + ouro) e o
 *   combate começa com a onda sorteada.
 * - Dia: o combate termina (relatório, heróis caídos, recompensas, nova onda), a fome
 *   passa, quem pernoitou volta a esperar um prato e o relógio de heróis recomeça.
 */
import { newDayDemand } from './reputation';
import { endCombat, startCombat } from './combat';
import { applyUpkeep, keepOvernightGuests, tickEffects, wakeOvernightGuests } from './heroes';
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
        heroes: { ...keepOvernightGuests(s.heroes), team: upkeep.team },
      },
      config,
    );
  }
  const ended = wakeOvernightGuests(endCombat(s, config, rng), config);
  return {
    ...ended,
    reputation: newDayDemand(ended.reputation),
    heroes: {
      ...ended.heroes,
      team: ended.heroes.team.map((h) => tickEffects(h.hungry ? { ...h, hungry: false } : h)),
      nextHeroIn: config.heroes.firstArrivalSeconds,
    },
  };
}

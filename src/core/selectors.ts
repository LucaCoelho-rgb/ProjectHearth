/**
 * Seletores: visões derivadas do estado prontas para a UI exibir.
 * Toda conta (custo, se dá para comprar, taxas) fica aqui, não nos componentes.
 */
import { getGeneratorCost, type GeneratorConfigMap } from './generators';
import type { ClockConfig } from './clock';
import {
  GENERATOR_IDS,
  type GameSnapshot,
  type GeneratorId,
  type PhaseId,
  type ResourceId,
} from './state';

export interface GeneratorView {
  id: GeneratorId;
  name: string;
  owned: number;
  /** Custo da próxima unidade. */
  nextCost: number;
  costResource: ResourceId;
  /** Há recurso suficiente para comprar a próxima unidade. */
  affordable: boolean;
  /** O gerador está operando na fase atual. */
  active: boolean;
}

export interface ClockView {
  phase: PhaseId;
  /** Segundos restantes inteiros, arredondados para cima (30 → 1). */
  secondsRemaining: number;
  /** Fração já decorrida da fase atual, de 0 a 1. */
  progress: number;
  dayNumber: number;
}

export function selectGenerators(
  state: GameSnapshot,
  configs: GeneratorConfigMap,
): GeneratorView[] {
  return GENERATOR_IDS.map((id) => {
    const config = configs[id];
    const owned = state.generators[id].owned;
    const nextCost = getGeneratorCost(config, owned);
    return {
      id,
      name: config.name,
      owned,
      nextCost,
      costResource: config.costResource,
      affordable: state.resources[config.costResource] >= nextCost,
      active: config.activePhases.includes(state.clock.phase),
    };
  });
}

export function selectClock(state: GameSnapshot, config: ClockConfig): ClockView {
  const { phase, phaseRemaining, dayNumber } = state.clock;
  const duration = config.phases[phase].durationSeconds;
  const progress = duration > 0 ? 1 - phaseRemaining / duration : 1;
  return {
    phase,
    secondsRemaining: Math.max(0, Math.ceil(phaseRemaining - 1e-9)),
    progress: Math.min(1, Math.max(0, progress)),
    dayNumber,
  };
}

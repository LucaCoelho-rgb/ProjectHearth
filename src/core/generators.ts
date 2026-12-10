/**
 * Geradores: configuração, custo e produção.
 */
import type { GeneratorId, GeneratorMap, PhaseId, ResourceId, ResourceMap } from './state';

/** Gera recurso do nada (ex.: Caçador → ingredientes). */
export interface ProduceEffect {
  kind: 'produce';
  output: ResourceId;
  /** Unidades por segundo, por gerador. */
  ratePerSecond: number;
}

/** Converte um recurso em outro, limitado pelo estoque de entrada (ex.: Garçom). */
export interface ConvertEffect {
  kind: 'convert';
  input: ResourceId;
  output: ResourceId;
  /** Unidades de entrada consumidas por segundo, por gerador (capacidade). */
  inputPerSecond: number;
  /** Unidades de saída por unidade de entrada. */
  outputPerInput: number;
}

export type GeneratorEffect = ProduceEffect | ConvertEffect;

/** Configuração declarativa de um gerador (valores vêm de `src/data`). */
export interface GeneratorConfig {
  id: GeneratorId;
  /** Nome exibido na UI. */
  name: string;
  /** Recurso usado para comprar. */
  costResource: ResourceId;
  /** Custo da primeira unidade. */
  baseCost: number;
  /** Custo = baseCost × costMultiplier^owned. */
  costMultiplier: number;
  /** Fases em que o gerador opera. */
  activePhases: readonly PhaseId[];
  effect: GeneratorEffect;
  /** Ordem de resolução dentro do tick (menor primeiro: Caçador antes do Garçom). */
  order: number;
}

export type GeneratorConfigMap = Record<GeneratorId, GeneratorConfig>;

/** Custo da próxima unidade, dada a quantidade já possuída. Arredondado para baixo. */
export function getGeneratorCost(config: GeneratorConfig, owned: number): number {
  return Math.floor(config.baseCost * Math.pow(config.costMultiplier, owned));
}

/** Aplica a produção/conversão de todos os geradores por `dtSeconds` dentro de uma única fase. */
export function applyProduction(
  resources: ResourceMap,
  generators: GeneratorMap,
  phase: PhaseId,
  dtSeconds: number,
  configs: GeneratorConfigMap,
): ResourceMap {
  const next: ResourceMap = { ...resources };
  if (dtSeconds <= 0) return next;

  const ordered = Object.values(configs).sort((a, b) => a.order - b.order);
  for (const config of ordered) {
    const owned = generators[config.id].owned;
    if (owned <= 0 || !config.activePhases.includes(phase)) continue;

    const effect = config.effect;
    if (effect.kind === 'produce') {
      next[effect.output] += effect.ratePerSecond * owned * dtSeconds;
    } else {
      const capacity = effect.inputPerSecond * owned * dtSeconds;
      const used = Math.min(capacity, Math.max(0, next[effect.input]));
      next[effect.input] -= used;
      next[effect.output] += used * effect.outputPerInput;
    }
  }
  return next;
}

/** Seletores da aba Coleta: geradores (Caçador/Coletor), unidades e áreas. */
import { AREA_IDS, type AreaId } from '../../data/areas';
import { collectableOutputs, getGeneratorCost } from '../generators';
import type { SimulationConfig } from '../loop';
import { GENERATOR_IDS, type GameSnapshot, type GeneratorId, type ResourceId } from '../state';

export interface GeneratorView {
  id: GeneratorId;
  name: string;
  owned: number;
  /** Custo da próxima unidade. */
  nextCost: number;
  costResource: ResourceId;
  /** Há recurso suficiente para comprar a próxima unidade. */
  affordable: boolean;
  /** O gerador está trabalhando agora (fase certa e jogo não pausado). */
  active: boolean;
  /** Nomes dos itens que ele pode trazer agora na área padrão ("Enviar todos para…"). */
  outputNames: string[];
  /** Segundos até a próxima entrega (menor temporizador), arredondados para cima; null sem unidades. */
  nextDeliveryIn: number | null;
  /** Cada unidade contratada, com a área onde trabalha. */
  units: CollectorUnitView[];
}

export interface CollectorUnitView {
  index: number;
  areaId: AreaId;
  areaName: string;
  /** Nomes dos itens que essa unidade pode trazer agora na área dela (só os de receitas conhecidas, com a regra ligada). */
  outputNames: string[];
  /** Segundos até a entrega dessa unidade (arredondados para cima). */
  nextDeliveryIn: number;
}

export interface CollectionAreasView {
  areas: { id: AreaId; name: string }[];
  /** Área do "Enviar todos para…" (novas unidades começam nela). */
  defaultArea: AreaId;
}

export function selectCollectionAreas(state: GameSnapshot, config: SimulationConfig): CollectionAreasView {
  return {
    areas: AREA_IDS.map((id) => ({ id, name: config.areas[id].name })),
    defaultArea: state.collectionArea,
  };
}

export function selectGenerators(state: GameSnapshot, config: SimulationConfig): GeneratorView[] {
  const names = (area: AreaId, id: GeneratorId) =>
    collectableOutputs(config.areas[area].outputs[id], state.knownRecipes, config).map(
      (item) => config.items[item].name,
    );
  return GENERATOR_IDS.map((id) => {
    const cfg = config.generators[id];
    const gen = state.generators[id];
    const nextCost = getGeneratorCost(cfg, gen.owned);
    const minTimer = gen.timers.length > 0 ? Math.min(...gen.timers) : null;
    return {
      id,
      name: cfg.name,
      owned: gen.owned,
      nextCost,
      costResource: cfg.costResource,
      affordable: state.resources[cfg.costResource] >= nextCost,
      active: !state.isPaused && cfg.activePhases.includes(state.clock.phase),
      outputNames: names(state.collectionArea, id),
      nextDeliveryIn: minTimer === null ? null : Math.max(0, Math.ceil(minTimer - 1e-9)),
      units: gen.timers.map((t, index) => {
        const area = config.areas[gen.areas[index]!];
        return {
          index,
          areaId: area.id,
          areaName: area.name,
          outputNames: names(area.id, id),
          nextDeliveryIn: Math.max(0, Math.ceil(t - 1e-9)),
        };
      }),
    };
  });
}

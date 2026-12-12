/**
 * Áreas de coleta. Apenas dados: nenhuma lógica aqui.
 * Cada Caçador/Coletor trabalha numa área; a área define o que cada função pode trazer.
 * Áreas novas (com ingredientes novos) entram aqui no futuro.
 */
import type { GeneratorId } from '../core/state';
import type { ItemId } from './items';

export const AREA_IDS = ['floresta'] as const;
export type AreaId = (typeof AREA_IDS)[number];

export interface AreaDef {
  id: AreaId;
  name: string;
  /** Itens que cada função traz nesta área (raridade e escassez seguem a tabela geral). */
  outputs: Record<GeneratorId, readonly ItemId[]>;
}

export const AREAS: Record<AreaId, AreaDef> = {
  floresta: {
    id: 'floresta',
    name: 'Floresta',
    outputs: {
      hunter: ['carne'],
      gatherer: ['ervas', 'ervas_finas', 'especiarias', 'frutas', 'cevada'],
    },
  },
};

/** Área inicial da partida e de saves antigos. */
export const STARTING_AREA: AreaId = 'floresta';

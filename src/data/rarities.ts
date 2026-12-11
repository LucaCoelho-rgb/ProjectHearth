/**
 * Raridades da Fase 2. Apenas dados: nenhuma lógica aqui.
 * Lendária e Mítica ficam para fases futuras (fora do escopo da Fase 2).
 */
export const RARITY_IDS = ['comum', 'incomum', 'raro', 'epico'] as const;
export type RarityId = (typeof RARITY_IDS)[number];

export interface RarityDef {
  id: RarityId;
  /** Nome exibido na UI. */
  name: string;
  /** Posição na escala (0 = mais comum). */
  tier: number;
  /** Peso na rolagem de coleta (proporcional; 50/25/15/10 = %). */
  dropWeight: number;
}

export const RARITIES: Record<RarityId, RarityDef> = {
  comum: { id: 'comum', name: 'Comum', tier: 0, dropWeight: 50 },
  incomum: { id: 'incomum', name: 'Incomum', tier: 1, dropWeight: 25 },
  raro: { id: 'raro', name: 'Raro', tier: 2, dropWeight: 15 },
  epico: { id: 'epico', name: 'Épico', tier: 3, dropWeight: 10 },
};

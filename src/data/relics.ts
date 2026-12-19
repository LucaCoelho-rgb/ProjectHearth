/**
 * Relíquias: meta-progressão comprada com Pontos de Prestígio entre as runs (Fase 3, Bloco 3,
 * aprovado por Luca em 2026-12-19). Apenas dados: os efeitos ficam em src/core/relics/.
 * Custo do nível N = baseCost × N. Os números finais ficam para o Bloco 6.
 */

export const RELIC_IDS = [
  'tomo_veterano',
  'estandarte_antigo',
  'bolsa_mercador',
  'bau_sem_fundo',
  'cofre_herdado',
] as const;
export type RelicId = (typeof RELIC_IDS)[number];

/** O que a relíquia muda (cada nível soma `perLevel`). */
export type RelicEffect =
  /** XP dos heróis × (1 + perLevel × nível). */
  | 'xp'
  /** +perLevel × nível no Σ% de HP, ATQ e DEF dos heróis. */
  | 'heroStats'
  /** Ouro das vendas (clientes e heróis) × (1 + perLevel × nível). */
  | 'saleGold'
  /** +perLevel × nível slots no estoque. */
  | 'inventorySlots'
  /** +perLevel × nível de ouro no começo da run. */
  | 'startingGold';

export interface RelicDef {
  id: RelicId;
  name: string;
  /** Efeito de um nível, para a UI. */
  text: string;
  effect: RelicEffect;
  perLevel: number;
  maxLevel: number;
  /** Custo do nível N = baseCost × N. */
  baseCost: number;
}

export const RELICS: Record<RelicId, RelicDef> = {
  tomo_veterano: {
    id: 'tomo_veterano',
    name: 'Tomo do Veterano',
    text: '+10% de XP dos heróis',
    effect: 'xp',
    perLevel: 0.1,
    maxLevel: 5,
    baseCost: 3,
  },
  estandarte_antigo: {
    id: 'estandarte_antigo',
    name: 'Estandarte Antigo',
    text: '+5% de HP, ATQ e DEF dos heróis',
    effect: 'heroStats',
    perLevel: 0.05,
    maxLevel: 5,
    baseCost: 5,
  },
  bolsa_mercador: {
    id: 'bolsa_mercador',
    name: 'Bolsa do Mercador',
    text: '+5% no ouro das vendas',
    effect: 'saleGold',
    perLevel: 0.05,
    maxLevel: 5,
    baseCost: 3,
  },
  bau_sem_fundo: {
    id: 'bau_sem_fundo',
    name: 'Baú sem Fundo',
    text: '+2 slots no estoque',
    effect: 'inventorySlots',
    perLevel: 2,
    maxLevel: 5,
    baseCost: 2,
  },
  cofre_herdado: {
    id: 'cofre_herdado',
    name: 'Cofre Herdado',
    text: '+10 de ouro no começo da run',
    effect: 'startingGold',
    perLevel: 10,
    maxLevel: 5,
    baseCost: 2,
  },
};

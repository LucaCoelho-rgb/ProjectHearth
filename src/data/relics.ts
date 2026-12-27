/**
 * Relíquias: meta-progressão comprada com Pontos de Prestígio entre as runs (Fase 3, Bloco 3,
 * aprovado por Luca em 2026-12-19). Apenas dados: os efeitos ficam em src/core/relics/.
 * Custo do nível N = baseCost × N. Números revistos no Bloco 6 (Luca, 2026-12-26).
 */

export const RELIC_IDS = [
  'tomo_veterano',
  'estandarte_antigo',
  'bolsa_mercador',
  'bau_sem_fundo',
  'cofre_herdado',
  'pe_de_coelho',
  'sangue_nobre',
  'martelo_mestre',
] as const;
export type RelicId = (typeof RELIC_IDS)[number];

/** O que a relíquia muda (cada nível soma `perLevel`). */
export type RelicEffect =
  /** XP dos heróis × (1 + perLevel × nível). */
  | 'xp'
  /** +perLevel × nível no Σ% de Força, Constituição e Agilidade dos heróis. */
  | 'heroStats'
  /** Ouro das vendas (clientes e heróis) × (1 + perLevel × nível). */
  | 'saleGold'
  /** +perLevel × nível slots no estoque. */
  | 'inventorySlots'
  /** +perLevel × nível de ouro no começo da run. */
  | 'startingGold'
  /** Chance de drop de equipamento × (1 + perLevel × nível) (chefe continua sempre). */
  | 'gearDrop'
  /** Lado negativo do Potencial encolhe perLevel × nível (0,09 = 9 pontos). */
  | 'potentialFloor'
  /** Custo do reparo × (1 − perLevel × nível). */
  | 'repairCost';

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
    text: '+8% de Força, Constituição e Agilidade dos heróis',
    effect: 'heroStats',
    perLevel: 0.08,
    maxLevel: 5,
    baseCost: 5,
  },
  bolsa_mercador: {
    id: 'bolsa_mercador',
    name: 'Bolsa do Mercador',
    text: '+10% no ouro das vendas',
    effect: 'saleGold',
    perLevel: 0.1,
    maxLevel: 5,
    baseCost: 3,
  },
  bau_sem_fundo: {
    id: 'bau_sem_fundo',
    name: 'Baú sem Fundo',
    text: '+4 slots no estoque',
    effect: 'inventorySlots',
    perLevel: 4,
    maxLevel: 5,
    baseCost: 2,
  },
  cofre_herdado: {
    id: 'cofre_herdado',
    name: 'Cofre Herdado',
    text: '+25 de ouro no começo da run',
    effect: 'startingGold',
    perLevel: 25,
    maxLevel: 5,
    baseCost: 2,
  },
  pe_de_coelho: {
    id: 'pe_de_coelho',
    name: 'Pé de Coelho',
    text: '+20% na chance de drop de equipamento',
    effect: 'gearDrop',
    perLevel: 0.2,
    maxLevel: 5,
    baseCost: 4,
  },
  sangue_nobre: {
    id: 'sangue_nobre',
    name: 'Sangue Nobre',
    text: '−9 pontos no pior Potencial possível dos heróis novos (de −45%)',
    effect: 'potentialFloor',
    perLevel: 0.09,
    maxLevel: 4,
    baseCost: 6,
  },
  martelo_mestre: {
    id: 'martelo_mestre',
    name: 'Martelo do Mestre de Obras',
    text: '−15% no custo do reparo da taverna',
    effect: 'repairCost',
    perLevel: 0.15,
    maxLevel: 5,
    baseCost: 2,
  },
};

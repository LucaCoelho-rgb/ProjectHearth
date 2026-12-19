/**
 * Equipamentos (Fase 3, Bloco 2; decisões do Luca em 2026-12-14). Apenas dados.
 * - 3 slots por herói: Arma, Armadura e Acessório. Por enquanto a Arma dá ATQ, a Armadura DEF e HP
 *   e o Acessório HP, mas não há regra de "1 atributo por slot": no futuro um item pode dar
 *   atributos de outras classes (ex.: armadura com Intelecto para o Sacerdote).
 * - Nível do item = noite em que caiu. Bônus = base × raridade × (1 + porNível × (nível − 1)).
 * - Drop: chance = porCusto × custo do inimigo; chefe (Lich) sempre dropa. Raridade = a do inimigo.
 * - Qualquer classe usa qualquer item por enquanto (itens de classe ficam para o futuro).
 * Números iniciais; os finais saem no rebalanceamento (Bloco 6).
 */
import type { HeroStatId } from './heroes';
import type { ItemId } from './items';
import type { RarityId } from './rarities';

export const GEAR_SLOT_IDS = ['arma', 'armadura', 'acessorio'] as const;
export type GearSlotId = (typeof GEAR_SLOT_IDS)[number];

export const GEAR_SLOT_NAMES: Record<GearSlotId, string> = {
  arma: 'Arma',
  armadura: 'Armadura',
  acessorio: 'Acessório',
};

/** Equipamentos do catálogo (são itens de `ITEMS` com kind "gear"). */
export const GEAR_IDS = ['espada', 'armadura', 'amuleto'] as const satisfies readonly ItemId[];
export type GearId = (typeof GEAR_IDS)[number];

export interface GearDef {
  id: GearId;
  slot: GearSlotId;
  /** Bônus fixo no nível 1, raridade Comum (entra no Σ fixos da fórmula de stats). */
  bonus: Partial<Record<HeroStatId, number>>;
}

export const GEAR: Record<GearId, GearDef> = {
  espada: { id: 'espada', slot: 'arma', bonus: { attack: 2 } },
  armadura: { id: 'armadura', slot: 'armadura', bonus: { defense: 2, hp: 10 } },
  amuleto: { id: 'amuleto', slot: 'acessorio', bonus: { hp: 15 } },
};

export interface GearRules {
  /** Multiplicador do bônus por raridade do item. */
  rarityMultiplier: Record<RarityId, number>;
  /** Crescimento do bônus por nível acima do 1 (0,1 = +10% por nível). */
  perLevel: number;
  /** Chance de drop por ponto de custo do inimigo (0,02 = 2% por ponto). */
  dropChancePerCost: number;
  /** Chefes sempre dropam. */
  bossAlwaysDrops: boolean;
  /** Chance de drop × isto (1 sem relíquias; definido pelo Pé de Coelho). */
  dropMultiplier: number;
}

export const GEAR_RULES: GearRules = {
  rarityMultiplier: { comum: 1, incomum: 1.5, raro: 2, epico: 3 },
  perLevel: 0.1,
  dropChancePerCost: 0.02,
  bossAlwaysDrops: true,
  dropMultiplier: 1,
};

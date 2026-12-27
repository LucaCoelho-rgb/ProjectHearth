/**
 * Equipamentos (Fase 3, Bloco 2; decisões do Luca em 2026-12-14). Apenas dados.
 * - 3 slots por herói: Arma, Armadura e Acessório. Por enquanto a Arma dá ATQ, a Armadura DEF e HP
 *   e o Acessório HP, mas não há regra de "1 atributo por slot": no futuro um item pode dar
 *   atributos de outras classes (ex.: armadura com Intelecto para o Sacerdote).
 * - Nível do item = max(1, ⌊noite² / (100 + noite)⌋) da noite em que caiu (Luca, 2026-12-22). Bônus = base × raridade × (1 + porNível × (nível − 1)).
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
  armadura: { id: 'armadura', slot: 'armadura', bonus: { constitution: 10 } },
  amuleto: { id: 'amuleto', slot: 'acessorio', bonus: { agility: 10, constitution: 5 } },
};

export interface GearRules {
  /** Multiplicador do bônus por raridade do item. */
  rarityMultiplier: Record<RarityId, number>;
  /** Crescimento do bônus por nível acima do 1 (0,1 = +10% por nível). */
  perLevel: number;
  /** Casas decimais do bônus final do item (4 guarda crítico e velocidade pequenos das propriedades). */
  bonusDecimals: number;
  /** Chance de drop por ponto de custo do inimigo (0,02 = 2% por ponto). */
  dropChancePerCost: number;
  /** Chefes sempre dropam. */
  bossAlwaysDrops: boolean;
  /** Chance de drop × isto (1 sem relíquias; definido pelo Pé de Coelho). */
  dropMultiplier: number;
  /** Nível do item que cai (ou que o inimigo veste) na noite x = max(1, ⌊x² / (levelCurve + x)⌋). */
  levelCurve: number;
  /**
   * Inimigos equipados (Bloco 5): cada slot tem chance própria, 0 até `fromNight` e depois
   * +`chancePerNight` por noite, até `maxChance`. Cada item vestido dá +`xpPerItem` do XP do inimigo.
   * Invocados não vestem nada. O drop continua sorteado como antes (não vem do item vestido).
   */
  enemyGear: { fromNight: number; chancePerNight: number; maxChance: number; xpPerItem: number };
  /** "Melhorar" de Dia (B7): +1 nível por base × raridade × growth^(nível − 1) de ouro, sem teto. */
  upgrade: { baseCost: number; rarityCost: Record<RarityId, number>; growth: number };
}

/** Stats que uma propriedade de item pode dar: os do herói e o crítico direto (B7). */
export type GearPropStat = HeroStatId | 'critChance' | 'critDamage';

export const GEAR_PROP_NAMES: Record<'critChance' | 'critDamage', string> = {
  critChance: 'Chance de crítico (%)',
  critDamage: 'Dano de crítico (%)',
};

export interface GearPropertyRules {
  /** Valor no nível 1, raridade Comum; multiplica pela raridade e sobe com o nível, como o bônus do tipo. */
  values: Partial<Record<GearPropStat, number>>;
  /** Stats que cada slot pode sortear (sem repetir no mesmo item). */
  pools: Record<GearSlotId, readonly GearPropStat[]>;
  /** Quantas propriedades o item sorteia por raridade (limitado ao tamanho do pool). */
  countByRarity: Record<RarityId, number>;
  /**
   * Encantamentos padrão de cada slot, sorteados só em itens épicos (Luca, 2026-12-27: dano de
   * fogo, queimadura, congelamento...). Vazio até o bloco de mecânicas definir os efeitos.
   */
  enchantments: Record<GearSlotId, readonly string[]>;
}

/** B7 (Luca, 2026-12-27): valores baixos para testar; 0/1/2/3 propriedades por raridade. */
export const GEAR_PROPERTIES: GearPropertyRules = {
  values: { attack: 0.25, defense: 0.25, hp: 2, critChance: 0.0025, critDamage: 0.0075, speed: 0.005 },
  pools: {
    arma: ['attack', 'critChance', 'critDamage', 'speed'],
    armadura: ['defense', 'hp'],
    acessorio: ['attack', 'defense', 'hp', 'critChance', 'critDamage', 'speed'],
  },
  countByRarity: { comum: 0, incomum: 1, raro: 2, epico: 3 },
  enchantments: { arma: [], armadura: [], acessorio: [] },
};

export const GEAR_RULES: GearRules = {
  rarityMultiplier: { comum: 1, incomum: 1.5, raro: 2, epico: 3 },
  perLevel: 0.1,
  bonusDecimals: 4,
  dropChancePerCost: 0.02,
  bossAlwaysDrops: true,
  dropMultiplier: 1,
  // Luca, 2026-12-22 (antes: nível = noite). Noite 20 → 3, 50 → 16, 100 → 50.
  levelCurve: 100,
  // Bloco 5 (Luca, 2026-12-24/25): 2%/noite por slot a partir da noite 8, até 60%; +15% de XP por item.
  enemyGear: { fromNight: 20, chancePerNight: 0.01, maxChance: 0.4, xpPerItem: 0.15 },
  // B7 (Luca, 2026-12-27): 10g × raridade × 1,5^(nível − 1).
  upgrade: { baseCost: 10, rarityCost: { comum: 1, incomum: 1.5, raro: 2, epico: 3 }, growth: 1.5 },
};

/**
 * Upgrades estáticos da taverna (Bloco 5). Apenas dados: nenhuma lógica aqui.
 * Custo do próximo nível = custo base × crescimento^nível atual (ver TAVERN em balance.ts).
 * O efeito de cada um está em src/core/upgrades.ts.
 */
/** O antigo upgrade Garçom virou gerador na v0.2.12 (ver `STAFF` em balance.ts). */
export const UPGRADE_IDS = ['muralhas', 'reforco', 'cardapio', 'fogao', 'linhas', 'salao', 'despensa'] as const;
export type UpgradeId = (typeof UPGRADE_IDS)[number];

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  /** Texto do efeito por nível, para a UI. */
  text: string;
  maxLevel: number;
  baseCost: number;
  /** Tamanho do efeito por nível (HP, fração ou slots, conforme o upgrade). */
  perLevel: number;
}

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  muralhas: {
    id: 'muralhas',
    name: 'Muralhas',
    text: '+100 HP máximo da taverna (e cura esses 100)',
    maxLevel: 5,
    baseCost: 40,
    perLevel: 100,
  },
  reforco: {
    id: 'reforco',
    name: 'Reforço',
    text: '−10% do dano que chega à taverna',
    maxLevel: 5,
    baseCost: 50,
    perLevel: 0.1,
  },
  cardapio: {
    id: 'cardapio',
    name: 'Cardápio',
    text: '+1 slot de prato no cardápio',
    maxLevel: 2,
    baseCost: 60,
    perLevel: 1,
  },
  fogao: {
    id: 'fogao',
    name: 'Fogão',
    text: '−15% no tempo de preparo dos pratos',
    maxLevel: 4,
    baseCost: 35,
    perLevel: 0.15,
  },
  linhas: {
    id: 'linhas',
    name: 'Linhas de produção',
    text: '+1 prato preparado ao mesmo tempo',
    maxLevel: 2,
    baseCost: 60,
    perLevel: 1,
  },
  salao: {
    id: 'salao',
    name: 'Salão',
    text: '+1 lugar na taverna (clientes e heróis)',
    maxLevel: 3,
    baseCost: 45,
    perLevel: 1,
  },
  // Fase 3, Bloco 2 (Luca, 2026-12-14: +4 slots por nível). Níveis e custo iniciais; finais no Bloco 6.
  despensa: {
    id: 'despensa',
    name: 'Despensa',
    text: '+4 slots no estoque',
    maxLevel: 3,
    baseCost: 40,
    perLevel: 4,
  },
};

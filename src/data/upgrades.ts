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
  /** Infinity = sem teto (B7: Fogão e Despensa; Muralhas e Reforço voltaram ao teto 5 na conferência final). */
  maxLevel: number;
  baseCost: number;
  /** Efeito por nível: HP ou slots somados; em Reforço e Fogão, multiplicador por nível. */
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
    text: 'Dano que chega à taverna ×0,9',
    maxLevel: 5,
    baseCost: 50,
    perLevel: 0.9,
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
    text: 'Tempo de preparo dos pratos ×0,85',
    maxLevel: Infinity,
    baseCost: 35,
    perLevel: 0.85,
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
    maxLevel: Infinity,
    baseCost: 40,
    perLevel: 4,
  },
};

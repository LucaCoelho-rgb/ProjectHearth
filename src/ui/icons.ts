/** Mapa dos ids do jogo para os ícones em public/icons (só apresentação). */
import { ITEMS } from '../data/items';
import type { ItemId } from '../data/items';

const UPGRADE_ICONS: Record<string, string> = {
  muralhas: 'muralhas',
  reforco: 'reforco',
  cardapio: 'cardapio_extra',
  fogao: 'fogao',
  linhas: 'linhas',
  salao: 'salao',
  despensa: 'despensa',
};

const GENERATOR_ICONS: Record<string, string> = {
  hunter: 'cacador',
  gatherer: 'coletor',
};

const SPECIAL_ICONS: Record<string, string> = {
  golpe: 'golpe_brutal',
  escudo: 'escudo_sagrado',
  cura: 'luz_restauradora',
  invocar: 'erguer_mortos',
  nova: 'nova_sombria',
  regeneracao: 'regeneracao',
  garras: 'garras',
};

const ITEM_FOLDERS = { ingredient: 'ingredientes', dish: 'pratos', drink: 'bebidas', gear: 'equipamentos' } as const;

export const icon = {
  upgrade: (id: string) => `upgrades/${UPGRADE_ICONS[id] ?? id}`,
  area: (id: string) => `areas/${id}`,
  generator: (id: string) => `geradores/${GENERATOR_ICONS[id] ?? id}`,
  item: (id: ItemId) => `${ITEM_FOLDERS[ITEMS[id].kind]}/${id}`,
  recipe: (id: string) => (id in ITEMS ? icon.item(id as ItemId) : `pratos/${id}`),
  heroClass: (id: string, form?: 'urso' | 'tigre' | null) => `classes/${form ? `${id}_${form}` : id}`,
  enemy: (id: string) => `inimigos/${id}`,
  relic: (id: string) => `reliquias/${id}`,
  special: (id: string) => `habilidades/${SPECIAL_ICONS[id] ?? id}`,
  talent: (id: string) => `talentos/${id}`,
};

/**
 * Catálogo de itens do estoque (ingredientes, pratos, bebidas e equipamentos) e tags de sabor.
 * Bônus e drop dos equipamentos ficam em src/data/equipment.ts.
 * Apenas dados: nenhuma lógica aqui.
 */
import type { RarityId } from './rarities';

export const TAG_IDS = ['terroso', 'picante', 'salgado', 'doce', 'maltado'] as const;
export type TagId = (typeof TAG_IDS)[number];

export const TAGS: Record<TagId, { id: TagId; name: string }> = {
  terroso: { id: 'terroso', name: 'Terroso' },
  picante: { id: 'picante', name: 'Picante' },
  salgado: { id: 'salgado', name: 'Salgado' },
  doce: { id: 'doce', name: 'Doce' },
  // Nenhum herói gosta de Maltado por enquanto (v0.2.12).
  maltado: { id: 'maltado', name: 'Maltado' },
};

export const ITEM_IDS = [
  'carne',
  'ervas',
  'ervas_finas',
  'especiarias',
  'frutas',
  'cevada',
  'bife_temperado',
  'carne_cozida_fina',
  'file_especiarias',
  'salada_frutas',
  'cerveja',
  'espada',
  'armadura',
  'amuleto',
] as const;
export type ItemId = (typeof ITEM_IDS)[number];

/**
 * ingredient = coletado; dish = prato da cozinha; drink = bebida (fila própria, seção própria no cardápio);
 * gear = equipamento dropado em combate (não empilha, tem nível).
 */
export type ItemKind = 'ingredient' | 'dish' | 'drink' | 'gear';

export interface ItemDef {
  id: ItemId;
  kind: ItemKind;
  /** Nome exibido na UI. */
  name: string;
  /** Raridades em que o item pode existir. */
  rarities: readonly RarityId[];
  /** Tags de sabor (vazio = sem tag). */
  tags: readonly TagId[];
}

export const ITEMS: Record<ItemId, ItemDef> = {
  carne: {
    id: 'carne',
    kind: 'ingredient',
    name: 'Carne',
    rarities: ['comum', 'incomum', 'raro', 'epico'],
    tags: [],
  },
  ervas: { id: 'ervas', kind: 'ingredient', name: 'Ervas', rarities: ['comum'], tags: ['terroso'] },
  ervas_finas: {
    id: 'ervas_finas',
    kind: 'ingredient',
    name: 'Ervas Finas',
    rarities: ['incomum'],
    tags: ['picante'],
  },
  especiarias: {
    id: 'especiarias',
    kind: 'ingredient',
    name: 'Especiarias',
    rarities: ['raro', 'epico'],
    tags: ['salgado'],
  },
  frutas: {
    id: 'frutas',
    kind: 'ingredient',
    name: 'Frutas',
    rarities: ['comum', 'incomum'],
    tags: ['doce'],
  },
  cevada: { id: 'cevada', kind: 'ingredient', name: 'Cevada', rarities: ['comum'], tags: ['maltado'] },
  bife_temperado: {
    id: 'bife_temperado',
    kind: 'dish',
    name: 'Bife Temperado',
    rarities: ['comum'],
    tags: ['terroso'],
  },
  carne_cozida_fina: {
    id: 'carne_cozida_fina',
    kind: 'dish',
    name: 'Carne Cozida Fina',
    rarities: ['incomum'],
    tags: ['picante'],
  },
  file_especiarias: {
    id: 'file_especiarias',
    kind: 'dish',
    name: 'Filé à Especiarias',
    rarities: ['raro', 'epico'],
    tags: ['salgado'],
  },
  salada_frutas: {
    id: 'salada_frutas',
    kind: 'dish',
    name: 'Salada de Frutas',
    rarities: ['comum', 'incomum'],
    tags: ['doce'],
  },
  cerveja: { id: 'cerveja', kind: 'drink', name: 'Cerveja', rarities: ['comum'], tags: ['maltado'] },
  espada: { id: 'espada', kind: 'gear', name: 'Espada', rarities: ['comum', 'incomum', 'raro', 'epico'], tags: [] },
  armadura: {
    id: 'armadura',
    kind: 'gear',
    name: 'Armadura',
    rarities: ['comum', 'incomum', 'raro', 'epico'],
    tags: [],
  },
  amuleto: { id: 'amuleto', kind: 'gear', name: 'Amuleto', rarities: ['comum', 'incomum', 'raro', 'epico'], tags: [] },
};

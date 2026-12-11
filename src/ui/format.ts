/** Formatação de exibição apenas (sem regra de jogo). */
import type { RarityId } from '../data/rarities';

const integer = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

/** Mostra a parte inteira; valores fracionários do core (ex.: 12,7) aparecem como 12. */
export function formatAmount(value: number): string {
  return integer.format(Math.floor(value));
}

const oneDecimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** Número para exibição: no máximo 1 casa decimal, arredondado para o mais próximo (ex.: 2,55 → 2,6). */
export function formatNumber(value: number): string {
  return oneDecimal.format(value);
}

export const RESOURCE_LABELS = {
  gold: 'Ouro',
} as const;

export const PHASE_LABELS = {
  day: 'Dia',
  night: 'Noite',
} as const;

/** Cores das raridades (só apresentação). */
export const RARITY_CLASSES: Record<RarityId, string> = {
  comum: 'border-neutral-500 bg-neutral-100',
  incomum: 'border-green-600 bg-green-50',
  raro: 'border-blue-600 bg-blue-50',
  epico: 'border-purple-600 bg-purple-50',
};

export const RARITY_TEXT: Record<RarityId, string> = {
  comum: 'text-neutral-600',
  incomum: 'text-green-700',
  raro: 'text-blue-700',
  epico: 'text-purple-700',
};

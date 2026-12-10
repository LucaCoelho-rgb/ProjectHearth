/** Formatação de exibição apenas (sem regra de jogo). */
const integer = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

/** Mostra a parte inteira; valores fracionários do core (ex.: 12,7) aparecem como 12. */
export function formatAmount(value: number): string {
  return integer.format(Math.floor(value));
}

export const RESOURCE_LABELS = {
  gold: 'Ouro',
  ingredients: 'Ingredientes',
} as const;

export const PHASE_LABELS = {
  day: 'Dia',
  night: 'Noite',
} as const;

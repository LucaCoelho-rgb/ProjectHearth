/** Número para exibição: no máximo 1 casa decimal, arredondado para o mais próximo (ex.: 2,55 → 2,6). */
const oneDecimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export function formatNumber(value: number): string {
  return oneDecimal.format(value);
}

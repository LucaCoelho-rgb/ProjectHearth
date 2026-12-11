/** Utilitários só para testes. */
import type { Rng } from './rng';

/** RNG que devolve uma sequência fixa, repetindo-a. */
export const fixedRng = (...values: number[]): Rng => {
  let i = 0;
  return () => values[i++ % values.length]!;
};

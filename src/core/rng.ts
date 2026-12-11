/**
 * RNG determinístico e serializável (mulberry32).
 * O estado do RNG é um inteiro de 32 bits guardado no GameState (`rngSeed`),
 * então a mesma semente + as mesmas ações geram sempre o mesmo jogo (testes reproduzíveis)
 * e o save continua a sequência de onde parou.
 */

/** Função que devolve um número em [0, 1). Injetável nos testes. */
export type Rng = () => number;

/** RNG com estado: `next()` sorteia e `seed()` devolve o estado atual para gravar. */
export interface SeededRng {
  next: Rng;
  seed(): number;
}

/** Normaliza qualquer número para um uint32. */
export function normalizeSeed(seed: number): number {
  return Math.floor(Math.abs(seed)) >>> 0;
}

export function createSeededRng(seed: number): SeededRng {
  let s = normalizeSeed(seed);
  return {
    next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    seed: () => s,
  };
}

/** Número uniforme em [min, max). */
export function rollBetween(rng: Rng, min: number, max: number): number {
  return min + (max - min) * rng();
}

/** Escolhe um elemento com probabilidade proporcional ao peso. */
export function pickWeighted<T>(rng: Rng, entries: readonly { value: T; weight: number }[]): T {
  const total = entries.reduce((sum, e) => sum + Math.max(0, e.weight), 0);
  if (entries.length === 0) throw new Error('pickWeighted: lista vazia');
  let roll = rng() * total;
  for (const entry of entries) {
    roll -= Math.max(0, entry.weight);
    if (roll < 0) return entry.value;
  }
  return entries[entries.length - 1]!.value;
}

/** Escolhe um elemento uniformemente. */
export function pickUniform<T>(rng: Rng, list: readonly T[]): T {
  if (list.length === 0) throw new Error('pickUniform: lista vazia');
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!;
}

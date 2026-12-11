import { describe, expect, it } from 'vitest';
import { formatNumber } from './format';

describe('formatNumber', () => {
  it('mostra no máximo 1 casa decimal, arredondando para o mais próximo', () => {
    expect(formatNumber(4.250000000000001)).toBe('4,3');
    expect(formatNumber(2.5499999)).toBe('2,5');
    expect(formatNumber(3.0000001)).toBe('3');
    expect(formatNumber(1.265)).toBe('1,3');
    expect(formatNumber(12)).toBe('12');
  });
});

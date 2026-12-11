import { describe, expect, it } from 'vitest';
import { createSeededRng, pickUniform, pickWeighted, rollBetween } from './rng';
import { fixedRng } from './test-utils';


describe('rng', () => {
  it('mesma semente gera a mesma sequência e continua de onde parou', () => {
    const a = createSeededRng(123);
    const b = createSeededRng(123);
    const seqA = [a.next(), a.next(), a.next()];
    expect([b.next(), b.next(), b.next()]).toEqual(seqA);
    const resumed = createSeededRng(a.seed());
    expect(resumed.next()).toBe(b.next());
  });

  it('valores ficam em [0, 1)', () => {
    const r = createSeededRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('rollBetween, pickWeighted e pickUniform', () => {
    expect(rollBetween(fixedRng(0.5), 3, 6)).toBe(4.5);
    const entries = [
      { value: 'a', weight: 50 },
      { value: 'b', weight: 25 },
      { value: 'c', weight: 25 },
    ];
    expect(pickWeighted(fixedRng(0), entries)).toBe('a');
    expect(pickWeighted(fixedRng(0.6), entries)).toBe('b');
    expect(pickWeighted(fixedRng(0.99), entries)).toBe('c');
    expect(pickUniform(fixedRng(0.99), ['x', 'y'])).toBe('y');
  });
});

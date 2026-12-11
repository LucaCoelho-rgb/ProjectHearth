import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardExceeded } from './guards';

describe('guards', () => {
  afterEach(() => vi.restoreAllMocks());

  it('avisa no console uma vez por laço e devolve o valor para a simulação seguir', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const state = { x: 1 };
    expect(guardExceeded('teste', 10, state)).toBe(state);
    expect(guardExceeded('teste', 10, state)).toBe(state);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0]![0]).toContain('Limite de segurança atingido em teste (10 voltas)');
  });
});

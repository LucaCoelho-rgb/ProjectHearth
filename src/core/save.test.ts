import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/balance';
import { step } from './loop';
import {
  createSaveFile,
  decodeExport,
  deserialize,
  encodeExport,
  migrate,
  serialize,
} from './save';
import { createInitialState, type GameState } from './state';

const played = (): GameState =>
  step(
    { ...createInitialState(), generators: { hunter: { owned: 2 }, waiter: { owned: 1 } } },
    37.5,
    SIMULATION,
  );

describe('save', () => {
  it('serialize → deserialize preserva o estado', () => {
    const state = played();
    const r = deserialize(serialize(state, 42));
    expect(r).toEqual({ ok: true, save: createSaveFile(state, 42) });
  });

  it('export Base64 → import preserva o estado', () => {
    const save = createSaveFile(played(), 42);
    const payload = encodeExport(save);
    expect(payload).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(decodeExport(payload)).toEqual({ ok: true, save });
  });

  it('aceita export com espaços e quebras de linha', () => {
    const save = createSaveFile(played(), 1);
    const payload = encodeExport(save);
    const wrapped = ` ${payload.slice(0, 10)}\n${payload.slice(10)} `;
    expect(decodeExport(wrapped)).toEqual({ ok: true, save });
  });

  it('descarta campos desconhecidos', () => {
    const save = createSaveFile(createInitialState(), 1);
    const r = migrate({ ...save, extra: true, state: { ...save.state, hack: 1 } });
    expect(r).toEqual({ ok: true, save });
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['%%%', 'invalid-base64'],
    [btoa('{nope'), 'invalid-json'],
    [btoa('{"schemaVersion":1}'), 'invalid-shape'],
    [btoa('[]'), 'invalid-shape'],
    [btoa('{"schemaVersion":99,"savedAt":0,"state":{}}'), 'unsupported-version'],
  ])('rejeita import inválido %j → %s', (payload, error) => {
    expect(decodeExport(payload)).toEqual({ ok: false, error });
  });

  it('rejeita valores negativos ou não numéricos', () => {
    const base = createSaveFile(createInitialState(), 1);
    const bad = [
      { ...base, state: { ...base.state, resources: { ingredients: -1, gold: 0 } } },
      { ...base, state: { ...base.state, resources: { ingredients: 0, gold: 'x' } } },
      { ...base, state: { ...base.state, generators: { hunter: { owned: 1.5 }, waiter: { owned: 0 } } } },
      { ...base, state: { ...base.state, clock: { ...base.state.clock, phase: 'dusk' } } },
    ];
    for (const data of bad) expect(migrate(data)).toEqual({ ok: false, error: 'invalid-shape' });
  });
});

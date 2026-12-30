// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { applyAction, createEngine, createInitialState, type GameEngine, type GameState } from '../core';
import { makeHero } from '../core/heroes';
import { createMemoryStorage, SAVE_STORAGE_KEY, serialize } from '../core/save';
import { fixedRng } from '../core/test-utils';
import { LOOP } from '../data/balance';
import { SIMULATION } from '../data/simulation';
import { App } from './App';

let root: Root;
let engine: GameEngine;

/** Abre o jogo com este save, como depois de recarregar a página. */
const open = (state: GameState) => {
  const storage = createMemoryStorage();
  storage.write(SAVE_STORAGE_KEY, serialize(state, 0));
  engine = createEngine({ simulation: SIMULATION, loop: LOOP, storage });
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root.render(<App engine={engine} />));
};

const findButton = (text: string) => [...document.querySelectorAll('button')].find((b) => b.textContent.includes(text));
const button = (text: string) => {
  const found = findButton(text);
  if (!found) throw new Error(`botão "${text}" não encontrado`);
  return found;
};
/** Clique com foco, como no navegador (o foco é o que cancela a confirmação ao sair). */
const click = (text: string) =>
  act(() => {
    button(text).focus();
    button(text).click();
  });
const gold = () => engine.getSnapshot().resources.gold;

/** Partida em andamento com `amount` de ouro. */
const playing = (amount: number): GameState => ({
  ...createInitialState(1),
  elapsedSeconds: 100,
  resources: { gold: amount },
});

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers(); // o tempo de jogo não anda sozinho
});
afterEach(() => {
  act(() => root.unmount());
  document.body.innerHTML = '';
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('Importar, no painel Save, só troca a partida no segundo clique', async () => {
  open(playing(50));
  click('Continuar');
  await act(async () => button('Exportar').click());
  act(() => engine.dispatch({ type: 'debugAddGold', amount: 100 }));

  click('Importar');
  expect(gold()).toBe(150);
  act(() => button('Substituir a partida atual?').blur());
  expect(findButton('Substituir a partida atual?')).toBeUndefined();

  click('Importar');
  click('Substituir a partida atual?');
  expect(gold()).toBe(50);
});

it('Importar e jogar, no menu inicial, só troca a partida no segundo clique', () => {
  open(playing(50));
  const exported = engine.command({ type: 'exportSave' });
  if (exported.type !== 'exported') throw new Error('não exportou');
  act(() => engine.dispatch({ type: 'debugAddGold', amount: 100 }));

  click('Importar save');
  const box = document.querySelector('textarea')!;
  act(() => {
    // O React só percebe a mudança pelo setter nativo seguido do evento.
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, exported.payload);
    box.dispatchEvent(new Event('input', { bubbles: true }));
  });
  click('Importar e jogar');
  expect(gold()).toBe(150);

  click('Substituir a partida atual?');
  expect(gold()).toBe(50);
  expect(document.querySelector('[data-start-menu]')).toBeNull();
});

it('recarregar na derrota: abrir as relíquias soma os PP uma vez e abre a loja', () => {
  const s = playing(0);
  const lost: GameState = { ...s, defense: { ...s.defense, defeated: true, nightsSurvived: 18 } };
  const expected = applyAction(lost, { type: 'newRun' }, SIMULATION).state.meta.prestigePoints;
  expect(expected).toBeGreaterThan(0);
  open(lost);

  click('Prestígio e relíquias');
  expect(engine.getSnapshot().meta.prestigePoints).toBe(expected);
  expect(document.querySelectorAll('[data-relic] button:not(:disabled)').length).toBeGreaterThan(0);

  click('Prestígio e relíquias'); // fecha
  click('Prestígio e relíquias'); // reabre
  expect(engine.getSnapshot().meta.prestigePoints).toBe(expected);
});

it('Equipe: de Dia o herói precisa de prato e pode ser dispensado; à Noite, nem um nem outro', () => {
  const day = playing(50);
  const hero = makeHero(1, 'druida', 'comum', fixedRng(0), SIMULATION);
  const s = { ...day, isPaused: true, heroes: { ...day.heroes, team: [hero] } };
  const showTeam = (state: GameState) => {
    open(state);
    click('Continuar');
    click('Balcão');
    return document.querySelector('[data-team]')!.textContent;
  };
  expect(showTeam(s)).toContain('Precisa de 1 prato à noite');
  expect(button('Dispensar').disabled).toBe(false);
  act(() => root.unmount());
  document.body.innerHTML = '';
  expect(showTeam({ ...s, clock: { ...s.clock, phase: 'night', phaseRemaining: 30 } })).toContain('Alimentado');
  expect(button('Dispensar (só de Dia)').disabled).toBe(true);
});

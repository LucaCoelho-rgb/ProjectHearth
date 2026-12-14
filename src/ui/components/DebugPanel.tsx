import { useState } from 'react';
import type { DebugView } from '../../core';
import { Icon } from '../Icon';

interface Props {
  view: DebugView;
  speed: number;
  onSpeed: (speed: number) => void;
  onAddGold: (amount: number) => void;
  onUnlockRecipes: () => void;
  onJumpToNight: (night: number) => void;
  onNewRunWithSeed: (seed: number) => void;
}

const SPEEDS = [1, 2, 4, 10] as const;

/** Painel de debug (aberto com `?debug=1` no endereço): atalhos para testar. Sem regra de jogo. */
export function DebugPanel({
  view,
  speed,
  onSpeed,
  onAddGold,
  onUnlockRecipes,
  onJumpToNight,
  onNewRunWithSeed,
}: Props) {
  const [night, setNight] = useState(view.dayNumber + 1);
  const [seed, setSeed] = useState(String(view.runSeed));
  const parsedSeed = Number(seed);
  const seedOk = seed.trim() !== '' && Number.isInteger(parsedSeed) && parsedSeed >= 0 && parsedSeed <= 0xffffffff;
  const button =
    'rounded border border-purple-700 bg-white px-2 py-0.5 hover:bg-purple-100 disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <section className="space-y-2 rounded border-2 border-dashed border-purple-700 bg-purple-50 p-4 text-sm" data-debug>
      <h2 className="font-bold text-purple-900">
        <Icon name="basicos/debug" /> Debug (só para testes)
      </h2>
      <p className="text-xs opacity-70">
        Semente da run: <span data-run-seed>{view.runSeed}</span> · {view.phase} {view.dayNumber} · noites vencidas{' '}
        {view.nightsSurvived}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Icon name="basicos/velocidade" /> Velocidade:
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={speed === s}
            className={`${button} ${speed === s ? 'bg-purple-200 font-bold' : ''}`}
            onClick={() => onSpeed(s)}
          >
            {s}x
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} onClick={() => onAddGold(100)}>
          +100 <Icon name="basicos/ouro" className="text-yellow-600" title="Ouro" />
        </button>
        <button type="button" className={button} disabled={view.missingRecipes === 0} onClick={onUnlockRecipes}>
          Liberar todas as receitas
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1">
          Pular para a noite
          <input
            type="number"
            min={view.dayNumber + 1}
            value={night}
            onChange={(e) => setNight(Math.floor(Number(e.target.value)))}
            className="w-16 rounded border border-neutral-400 px-1"
          />
        </label>
        <button
          type="button"
          className={button}
          disabled={!view.canJump || !(night > view.dayNumber)}
          onClick={() => onJumpToNight(night)}
        >
          Ir
        </button>
        <span className="text-xs opacity-60">vai para o Dia antes dela; noites anteriores contam como vencidas</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1">
          Nova partida com a semente
          <input
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            inputMode="numeric"
            className="w-32 rounded border border-neutral-400 px-1"
          />
        </label>
        <button type="button" className={button} disabled={!seedOk} onClick={() => onNewRunWithSeed(parsedSeed)}>
          Começar
        </button>
      </div>
    </section>
  );
}

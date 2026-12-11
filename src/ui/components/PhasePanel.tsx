import type { ClockView } from '../../core';
import { PHASE_LABELS } from '../format';

interface Props {
  clock: ClockView;
  onTogglePause: () => void;
  onSkipToNight: () => void;
}

export function PhasePanel({ clock, onTogglePause, onSkipToNight }: Props) {
  const isDay = clock.phase === 'day';
  const button = `rounded border px-3 py-1 ${
    isDay ? 'border-amber-700 hover:bg-amber-200' : 'border-indigo-300 hover:bg-slate-700'
  } disabled:cursor-not-allowed disabled:opacity-40`;
  return (
    <section
      aria-live="polite"
      data-phase={clock.phase}
      className={`rounded border-2 p-4 ${
        isDay ? 'border-amber-500 bg-amber-100 text-amber-950' : 'border-indigo-400 bg-slate-800 text-slate-100'
      }`}
    >
      <div className="flex items-baseline justify-between">
        <h2 className="text-2xl font-bold">
          {isDay ? '☀' : '☾'} {PHASE_LABELS[clock.phase]} {clock.dayNumber}
        </h2>
        <span className="text-lg tabular-nums">
          {clock.isPaused && <span className="mr-2 text-sm font-bold">PAUSADO</span>}
          {clock.secondsRemaining}s
        </span>
      </div>
      <p className="text-sm opacity-80">
        {clock.isPaused
          ? 'O tempo está parado. Prepare-se e aperte Continuar.'
          : isDay
            ? 'Dia: caçadores e coletores trazem ingredientes para o estoque.'
            : 'Noite: a coleta está parada e a equipe defende a taverna.'}
      </p>
      <div className="mt-2 h-2 w-full overflow-hidden rounded bg-black/15">
        <div
          className={`h-full ${isDay ? 'bg-amber-500' : 'bg-indigo-400'}`}
          style={{ width: `${clock.progress * 100}%` }}
        />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={button} onClick={onTogglePause}>
          {clock.isPaused ? '▶ Continuar' : '⏸ Pausar'}
        </button>
        <button type="button" className={button} onClick={onSkipToNight} disabled={!clock.canSkipToNight}>
          ☾ Pular para a Noite
        </button>
      </div>
    </section>
  );
}

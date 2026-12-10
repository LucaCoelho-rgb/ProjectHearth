import type { ClockView } from '../../core';
import { PHASE_LABELS } from '../format';

export function PhasePanel({ clock }: { clock: ClockView }) {
  const isDay = clock.phase === 'day';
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
        <span className="text-lg tabular-nums">{clock.secondsRemaining}s</span>
      </div>
      <p className="text-sm opacity-80">
        {isDay ? 'Produção ativa: caçadores caçam e garçons vendem.' : 'Noite: a produção está pausada.'}
      </p>
      <div className="mt-2 h-2 w-full overflow-hidden rounded bg-black/15">
        <div
          className={`h-full ${isDay ? 'bg-amber-500' : 'bg-indigo-400'}`}
          style={{ width: `${clock.progress * 100}%` }}
        />
      </div>
    </section>
  );
}

import type { ClockView, RunProgressView } from '../../core';
import { PHASE_LABELS, formatAmount } from '../format';
import { Icon } from '../Icon';
import { RunProgressBadge } from './RunProgressBadge';

interface Props {
  clock: ClockView;
  gold: number;
  progress: RunProgressView;
  onTogglePause: () => void;
  onSkipToNight: () => void;
  onSkipToDay: () => void;
  onMenu: () => void;
}

/** Barra fixa no topo de todas as abas: fase, tempo, pausa, pular, pontuação, ouro e Menu. */
export function TopBar({ clock, gold, progress, onTogglePause, onSkipToNight, onSkipToDay, onMenu }: Props) {
  const isDay = clock.phase === 'day';
  const button = `rounded border px-2 py-1 text-sm ${
    isDay ? 'border-amber-700 hover:bg-amber-200' : 'border-indigo-300 hover:bg-slate-700'
  } disabled:cursor-not-allowed disabled:opacity-40`;
  return (
    <section
      data-phase={clock.phase}
      className={`sticky top-0 z-10 rounded-b border-2 border-t-0 px-4 py-2 shadow ${
        isDay ? 'border-amber-500 bg-amber-100 text-amber-950' : 'border-indigo-400 bg-slate-800 text-slate-100'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">
          <Icon name={isDay ? 'basicos/dia' : 'basicos/noite'} size={20} />{' '}
          {/* Só a troca de fase é anunciada pelo leitor de tela; o cronômetro muda a cada segundo. */}
          <span aria-live="polite">
            {PHASE_LABELS[clock.phase]} {clock.dayNumber}
          </span>
          <span className="ml-2 text-base font-normal tabular-nums">
            {clock.isPaused && <span className="mr-1 text-xs font-bold">PAUSADO</span>}
            <Icon name="basicos/tempo" size={14} /> {clock.secondsRemaining}s
          </span>
        </h2>
        <span className="flex items-baseline gap-3">
          <RunProgressBadge progress={progress} />
          <span className="text-lg font-bold tabular-nums" data-resource="gold" title="Ouro">
            <Icon name="basicos/ouro" size={20} className="text-yellow-600" /> {formatAmount(gold)}
          </span>
        </span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-black/15">
        <div
          className={`h-full ${isDay ? 'bg-amber-500' : 'bg-indigo-400'}`}
          style={{ width: `${clock.progress * 100}%` }}
        />
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" className={button} onClick={onTogglePause}>
          <Icon name={clock.isPaused ? 'basicos/continuar' : 'basicos/pausar'} size={14} />{' '}
          {clock.isPaused ? 'Continuar' : 'Pausar'}
        </button>
        {isDay ? (
          <button type="button" className={button} onClick={onSkipToNight} disabled={!clock.canSkipToNight}>
            <Icon name="basicos/pular_noite" size={14} /> Pular para a Noite
          </button>
        ) : (
          <button
            type="button"
            className={button}
            onClick={onSkipToDay}
            disabled={!clock.canSkipToDay}
            title={clock.canSkipToDay ? undefined : 'A Noite acaba sozinha quando a onda toda cai'}
          >
            <Icon name="basicos/pular_dia" size={14} /> Pular para o Dia
          </button>
        )}
        <button type="button" className={`${button} ml-auto`} onClick={onMenu}>
          <Icon name="basicos/menu" size={14} /> Menu
        </button>
      </div>
    </section>
  );
}

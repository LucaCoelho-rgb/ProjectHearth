import { useEffect } from 'react';
import type { PhaseTransitionView } from '../../core';
import { Icon } from '../Icon';

interface Props {
  view: PhaseTransitionView;
  /** Duração do aviso em ms (o engine segura o tempo de jogo pelo mesmo período). */
  durationMs: number;
  onDone: () => void;
}

/** Aviso em tela cheia na virada Dia/Noite, com escurecimento suave na entrada e na saída. */
export function TransitionOverlay({ view, durationMs, onDone }: Props) {
  useEffect(() => {
    const id = setTimeout(onDone, durationMs);
    return () => clearTimeout(id);
  }, [durationMs, onDone]);

  const night = view.phase === 'night';
  return (
    <div
      role="status"
      aria-live="assertive"
      data-transition={view.phase}
      className={`phase-transition fixed inset-0 z-50 flex flex-col items-center justify-center ${
        night ? 'bg-slate-950/85 text-indigo-100' : 'bg-amber-50/85 text-amber-950'
      }`}
      style={{ animationDuration: `${durationMs}ms` }}
    >
      <Icon name={night ? 'basicos/noite' : 'basicos/dia'} size={56} />
      <p className="mt-3 font-mono text-4xl font-bold tracking-wide">{view.title}</p>
      <p className="mt-1 font-mono text-lg">{view.subtitle}</p>
    </div>
  );
}

import type { HeroesView } from '../../core';
import { HeroCard } from './HeroCard';
import { Icon } from '../Icon';
import { formatNumber } from '../format';

interface Props {
  heroes: HeroesView;
  onRecruit: (heroId: number) => void;
  /** Abre a ficha de stats do herói. */
  onInspect: (heroId: number) => void;
}

const BLOCKERS = { 'team-full': 'equipe cheia', gold: 'ouro insuficiente' } as const;

export function VisitorsPanel({ heroes, onRecruit, onInspect }: Props) {
  return (
    <section className="rounded border border-neutral-400 p-4" data-visitors>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-bold">
          <Icon name="basicos/balcao" /> Heróis na taverna
        </h2>
        <span className="text-sm opacity-70">
          {heroes.nextHeroIn === null ? 'À noite não chegam heróis' : `Próxima chance em ${heroes.nextHeroIn}s`}
        </span>
      </div>
      <p className="mb-2 text-xs opacity-70">
        Se aparecer um herói agora:{' '}
        {heroes.classOdds.map((o) => `${o.className} ${Math.round(o.chance * 100)}%`).join(' · ')}. As tags dos pratos
        prontos no cardápio atraem as classes que gostam delas.
      </p>
      {heroes.visitors.length === 0 ? (
        <p className="text-sm opacity-60">Nenhum herói por aqui.</p>
      ) : (
        <ul className="space-y-2">
          {heroes.visitors.map((v) => (
            <li key={v.id}>
              <HeroCard hero={v} onInspect={onInspect}>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span>
                    {v.overnight && (
                      <span className="mr-2 rounded bg-indigo-100 px-1 text-xs text-indigo-900" data-overnight>
                        <Icon name="basicos/noite" size={12} /> Pernoitando
                      </span>
                    )}
                    {v.status === 'waiting' &&
                      (v.overnight
                        ? 'Esperando um prato que ele goste (não vai embora de noite)'
                        : `Esperando um prato que ele goste (vai embora em ${v.secondsLeft}s)`)}
                    {v.status === 'ordered' &&
                      (v.queued
                        ? `Pediu ${v.dishName}, esperando atendimento`
                        : `Sendo atendido: ${v.dishName} (${v.secondsLeft}s)`)}
                    {v.status === 'eating' && `Comendo ${v.dishName} (${v.secondsLeft}s)`}
                    {v.status === 'ready' &&
                      (v.overnight
                        ? `Satisfeito com ${v.dishName}.`
                        : `Satisfeito com ${v.dishName}. Fica até a noite.`)}
                    {v.overnight && heroes.nextHeroIn === null && (
                      <span className="block text-xs opacity-70">Recrutável amanhã, depois de comer de novo.</span>
                    )}
                  </span>
                  {v.status === 'ready' && (
                    <span className="flex items-center gap-2">
                      {v.blocker && <span className="opacity-60">{BLOCKERS[v.blocker]}</span>}
                      <button
                        type="button"
                        disabled={!v.canRecruit}
                        onClick={() => onRecruit(v.id)}
                        className="rounded border border-neutral-600 bg-white px-2 py-0.5 hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Recrutar
                        {v.fee > 0 && (
                          <>
                            {' '}
                            ({formatNumber(v.fee)} <Icon name="basicos/ouro" className="text-yellow-600" title="Ouro" />
                            )
                          </>
                        )}
                      </button>
                    </span>
                  )}
                </div>
              </HeroCard>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

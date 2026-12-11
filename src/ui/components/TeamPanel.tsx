import { useState } from 'react';
import type { HeroesView } from '../../core';
import { HeroCard } from './HeroCard';
import { Icon } from '../Icon';
import { formatNumber } from '../format';

interface Props {
  heroes: HeroesView;
  onDismiss: (heroId: number) => void;
  onRevive: (heroId: number) => void;
}

export function TeamPanel({ heroes, onDismiss, onRevive }: Props) {
  const [confirm, setConfirm] = useState<number | null>(null);
  return (
    <section className="rounded border border-neutral-400 p-4" data-team>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-bold">
          <Icon name="funcoes/tank" /> Equipe de defesa
        </h2>
        <span className="text-sm tabular-nums opacity-70">
          {heroes.team.length}/{heroes.teamLimit} heróis
        </span>
      </div>
      {heroes.team.length > 0 && (
        <p className="mb-2 text-xs opacity-70">
          Na virada para a noite: {heroes.upkeep.dishes} prato(s) com a tag de cada herói de pé
          {heroes.upkeep.gold > 0 ? ` e ${formatNumber(heroes.upkeep.gold)} de ouro` : ''}. Sem isso, o herói luta com
          fome (−50% de ataque).
        </p>
      )}
      {heroes.team.length === 0 ? (
        <p className="text-sm opacity-60">Ninguém recrutado ainda. Sirva um prato que um herói goste e recrute.</p>
      ) : (
        <ul className="space-y-2">
          {heroes.team.map((h) => (
            <li key={h.id}>
              <HeroCard hero={h}>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span>
                    {h.dead ? (
                      <b className="text-red-700">Caído em combate: não luta até ser revivido</b>
                    ) : h.hungry ? (
                      <b className="text-red-700">Com fome esta noite (−50% de ataque)</b>
                    ) : h.mealCredit ? (
                      'Comeu na visita: a 1ª noite já está paga'
                    ) : (
                      'Alimentado'
                    )}
                    {h.goldUpkeep > 0 && (
                      <span className="opacity-70"> · manutenção {formatNumber(h.goldUpkeep)} ouro/dia</span>
                    )}
                  </span>
                  {h.dead && (
                    <button
                      type="button"
                      disabled={!h.canRevive}
                      onClick={() => onRevive(h.id)}
                      className="rounded border border-neutral-600 bg-white px-2 py-0.5 hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Icon name="basicos/reviver" size={12} /> Reviver ({formatNumber(h.reviveCost)}{' '}
                      <Icon name="basicos/ouro" className="text-yellow-600" title="Ouro" />)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => (confirm === h.id ? (onDismiss(h.id), setConfirm(null)) : setConfirm(h.id))}
                    onBlur={() => setConfirm(null)}
                    className="rounded border border-red-500 px-2 py-0.5 text-red-700 hover:bg-red-50"
                  >
                    {confirm === h.id ? 'Confirmar?' : 'Dispensar'}
                  </button>
                </div>
              </HeroCard>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

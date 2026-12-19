import type { RelicsView } from '../../core';
import type { RelicId } from '../../data/relics';
import { Icon } from '../Icon';
import { icon } from '../icons';

interface Props {
  view: RelicsView;
  onBuy: (relicId: RelicId) => void;
  onClose: () => void;
}

/** Prestígio: saldo de PP e as relíquias (comprar só entre as partidas). */
export function RelicsPanel({ view, onBuy, onClose }: Props) {
  return (
    <section
      className="mx-auto mt-6 max-w-md space-y-3 rounded border-2 border-purple-700 bg-purple-50 p-4"
      data-relics
    >
      <header className="flex items-baseline justify-between">
        <h2 className="text-lg font-bold">
          <Icon name="basicos/prestigio" size={18} /> Prestígio
        </h2>
        <span className="font-bold tabular-nums" data-prestige-points>
          {view.prestigePoints} PP
        </span>
      </header>
      <p className="text-xs opacity-70">
        {view.shopOpen
          ? 'As relíquias ficam para sempre e valem a partir desta partida.'
          : 'Só dá para comprar entre as partidas: antes de começar a próxima, depois da derrota ou ao encerrar esta.'}
      </p>
      <ul className="space-y-2">
        {view.relics.map((r) => (
          <li
            key={r.id}
            className="flex items-center gap-3 rounded border border-purple-300 bg-white p-2"
            data-relic={r.id}
          >
            <Icon name={icon.relic(r.id)} size={28} className="text-purple-800" />
            <div className="flex-1 text-sm">
              <p className="font-bold">
                {r.name}{' '}
                <span className="font-normal tabular-nums opacity-70">
                  {r.level}/{r.maxLevel}
                </span>
              </p>
              <p className="text-xs">{r.text} por nível</p>
            </div>
            <button
              type="button"
              className="rounded border border-purple-700 px-2 py-1 text-sm tabular-nums hover:bg-purple-100 disabled:cursor-not-allowed disabled:opacity-40"
              disabled={!r.canBuy}
              onClick={() => onBuy(r.id)}
            >
              {r.nextCost === null ? 'Máximo' : `${r.nextCost} PP`}
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="w-full rounded border border-purple-700 px-3 py-1 text-sm hover:bg-purple-100"
        onClick={onClose}
      >
        Fechar
      </button>
    </section>
  );
}

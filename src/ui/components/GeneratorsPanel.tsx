import type { GeneratorId, GeneratorView } from '../../core';
import { RESOURCE_LABELS, formatAmount } from '../format';

interface Props {
  generators: GeneratorView[];
  onBuy: (id: GeneratorId) => void;
}

export function GeneratorsPanel({ generators, onBuy }: Props) {
  return (
    <section className="rounded border border-neutral-400 p-4">
      <h2 className="mb-2 font-bold">Equipe</h2>
      <ul className="space-y-2">
        {generators.map((g) => (
          <li key={g.id} className="flex items-center justify-between gap-4" data-generator={g.id}>
            <div>
              <span className="font-bold">{g.name}</span>{' '}
              <span className="tabular-nums" data-owned>
                × {g.owned}
              </span>
              {!g.active && <span className="ml-2 text-xs opacity-60">(descansando)</span>}
            </div>
            <button
              type="button"
              onClick={() => onBuy(g.id)}
              disabled={!g.affordable}
              className="rounded border border-neutral-600 px-3 py-1 tabular-nums hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            >
              Comprar ({formatAmount(g.nextCost)} {RESOURCE_LABELS[g.costResource]})
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

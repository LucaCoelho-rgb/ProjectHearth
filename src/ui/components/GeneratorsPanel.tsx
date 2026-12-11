import type { GeneratorId, GeneratorView } from '../../core';
import { RESOURCE_LABELS, formatAmount } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';

interface Props {
  generators: GeneratorView[];
  onBuy: (id: GeneratorId) => void;
}

export function GeneratorsPanel({ generators, onBuy }: Props) {
  return (
    <section className="rounded border border-neutral-400 p-4">
      <h2 className="mb-2 font-bold">
        <Icon name="geradores/coletor" /> Equipe de coleta
      </h2>
      <ul className="space-y-3">
        {generators.map((g) => (
          <li key={g.id} className="flex items-center justify-between gap-4" data-generator={g.id}>
            <div>
              <div>
                <Icon name={icon.generator(g.id)} size={18} /> <span className="font-bold">{g.name}</span>{' '}
                <span className="tabular-nums" data-owned>
                  × {g.owned}
                </span>
                {g.owned > 0 && !g.active && <span className="ml-2 text-xs opacity-60">(parado)</span>}
              </div>
              <div className="text-xs opacity-70">
                Traz: {g.outputNames.join(', ')}
                {g.nextDeliveryIn !== null && <> · próxima entrega em {g.nextDeliveryIn}s</>}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onBuy(g.id)}
              disabled={!g.affordable}
              className="shrink-0 rounded border border-neutral-600 px-3 py-1 tabular-nums hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
            >
              Contratar ({formatAmount(g.nextCost)} <Icon name="basicos/ouro" className="text-yellow-600" title={RESOURCE_LABELS[g.costResource]} />)
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

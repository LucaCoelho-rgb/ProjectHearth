import type { ReputationView } from '../../core';
import { formatNumber } from '../format';

interface Props {
  reputation: ReputationView;
}

/** Reputação da taverna: as vendas feitas encurtam o intervalo entre clientes. */
export function ReputationPanel({ reputation }: Props) {
  return (
    <section className="rounded border border-neutral-400 p-4" data-reputation>
      <div className="flex items-baseline justify-between">
        <h2 className="font-bold">Reputação</h2>
        <span className="text-sm tabular-nums">
          <b data-sales>{reputation.sales}</b> {reputation.sales === 1 ? 'venda' : 'vendas'}
        </span>
      </div>
      <p className="mt-1 text-xs opacity-70" data-interval>
        Um cliente a cada {formatNumber(reputation.intervalSeconds)}s (começa em {reputation.baseSeconds}s; cada venda
        encurta, até {reputation.minSeconds}s).
      </p>
    </section>
  );
}

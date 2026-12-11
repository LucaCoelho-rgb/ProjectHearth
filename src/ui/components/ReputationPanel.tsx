import type { ReputationView } from '../../core';

interface Props {
  reputation: ReputationView;
}

/** Reputação da taverna. Por enquanto só mostra as vendas feitas. */
export function ReputationPanel({ reputation }: Props) {
  return (
    <section className="rounded border border-neutral-400 p-4" data-reputation>
      <div className="flex items-baseline justify-between">
        <h2 className="font-bold">Reputação</h2>
        <span className="text-sm tabular-nums">
          <b data-sales>{reputation.sales}</b> {reputation.sales === 1 ? 'venda' : 'vendas'}
        </span>
      </div>
    </section>
  );
}

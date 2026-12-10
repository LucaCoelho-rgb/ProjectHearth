import { RESOURCE_IDS, type ResourceMap } from '../../core';
import { RESOURCE_LABELS, formatAmount } from '../format';

export function ResourcesPanel({ resources }: { resources: Readonly<ResourceMap> }) {
  return (
    <section className="rounded border border-neutral-400 p-4">
      <h2 className="mb-2 font-bold">Recursos</h2>
      <dl className="grid grid-cols-2 gap-2">
        {RESOURCE_IDS.map((id) => (
          <div key={id}>
            <dt className="text-sm opacity-70">{RESOURCE_LABELS[id]}</dt>
            <dd className="text-2xl tabular-nums" data-resource={id}>
              {formatAmount(resources[id])}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

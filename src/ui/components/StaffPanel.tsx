import type { ServiceView } from '../../core';
import { Icon } from '../Icon';
import { formatNumber } from '../format';

interface Props {
  service: ServiceView;
  onHire: () => void;
}

/** Atendimento: o taverneiro e os Garçons atendem clientes e heróis antes de eles comerem. */
export function StaffPanel({ service, onHire }: Props) {
  return (
    <section className="rounded border border-neutral-400 p-4 text-sm" data-staff>
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">
          <Icon name="geradores/garcom" /> {service.waiterName} × {service.waiters}
        </h2>
        <button
          type="button"
          onClick={onHire}
          disabled={!service.canHire}
          className="rounded border border-neutral-600 px-3 py-1 hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Contratar ({formatNumber(service.nextWaiterCost)} <Icon name="basicos/ouro" className="text-yellow-600" />)
        </button>
      </div>
      <p className="mt-1 text-xs opacity-70">
        {service.attendants} {service.attendants === 1 ? 'atendente' : 'atendentes'} (o taverneiro
        {service.waiters > 0 ? ` + ${service.waiters} ${service.waiters === 1 ? 'Garçom' : 'Garçons'}` : ''}). Cada um
        leva {formatNumber(service.serviceSeconds)}s para atender uma pessoa; só depois ela começa a comer.
        {service.waiting > 0 ? ` Esperando atendimento: ${service.waiting}.` : ''}
      </p>
    </section>
  );
}

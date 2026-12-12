import type { TavernView } from '../../core';
import { Icon } from '../Icon';
import { formatNumber } from '../format';

interface Props {
  tavern: TavernView;
}

/** Salão: lotação, próximo cliente, quem está esperando atendimento ou comendo, e estatísticas. */
export function SalonPanel({ tavern }: Props) {
  const full = tavern.occupancy >= tavern.capacity;
  return (
    <section className="rounded border border-neutral-400 p-4 text-sm" data-tavern>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-bold">
          <Icon name="basicos/cliente" /> Salão
        </h2>
        <span className={`tabular-nums ${full ? 'font-bold text-red-700' : ''}`} data-occupancy>
          <Icon name="basicos/lotacao" size={14} /> {tavern.occupancy}/{tavern.capacity} lugares
          {full ? ' · lotado' : ''}
        </span>
      </div>
      <div>
        {tavern.nextCustomerIn === null
          ? 'Noite: nenhum cliente passa.'
          : `Próximo cliente passa em ${tavern.nextCustomerIn}s${
              full
                ? ' (lotado: ele vai embora)'
                : tavern.menuHasStock
                  ? ''
                  : ' (nada pronto no cardápio: ele não entra)'
            }.`}
      </div>
      {tavern.diners.map((d, i) => (
        <div key={i} className="text-xs" data-diner={d.status}>
          <Icon name="basicos/cliente" size={12} /> Cliente com {d.names} ·{' '}
          {d.status === 'eating'
            ? `comendo, paga ${formatNumber(d.price)}g em ${d.secondsLeft}s`
            : d.queued
              ? 'esperando um atendente livre'
              : `sendo atendido (${d.secondsLeft}s)`}
        </div>
      ))}
      <div className="mt-1 text-xs opacity-70">
        Clientes: {tavern.customersServed} servidos de {tavern.customersPassed} que passaram
        {tavern.customersTurnedAway > 0 ? ` (${tavern.customersTurnedAway} foram embora: lotado)` : ''} · +
        {formatNumber(tavern.goldEarned)}g em vendas
      </div>
    </section>
  );
}

import type { ReputationView } from '../../core';
import { formatNumber, formatPercent } from '../format';
import { Icon } from '../Icon';

interface Props {
  reputation: ReputationView;
}

/** Reputação da taverna: nível (chance de entrar e preço) e vendas (intervalo entre clientes). */
export function ReputationPanel({ reputation: r }: Props) {
  return (
    <section className="rounded border border-neutral-400 p-4" data-reputation>
      <div className="flex items-baseline justify-between">
        <h2 className="font-bold">
          <Icon name="basicos/reputacao" size={16} /> Reputação{' '}
          <span data-reputation-level>
            nível {r.level}/{r.maxLevel}
          </span>
        </h2>
        <span className="text-sm tabular-nums">
          <b data-sales>{r.sales}</b> {r.sales === 1 ? 'venda' : 'vendas'}
        </span>
      </div>
      <p className="mt-1 text-xs tabular-nums" data-reputation-points>
        {r.nextLevelPoints === null
          ? `${formatNumber(r.points)} pontos (nível máximo)`
          : `${formatNumber(r.points)}/${r.nextLevelPoints} pontos para o nível ${r.level + 1}`}{' '}
        · +{r.pointsPerSale} por venda, −{r.pointsPerTavernHit} por golpe direto na taverna
      </p>
      <p className="mt-1 text-xs" data-reputation-effects>
        Chance de entrar {formatPercent(r.entryBonus)} · preço recomendado {formatPercent(r.priceBonus)}
      </p>
      <p className="mt-1 text-xs opacity-70" data-interval>
        Um cliente a cada {formatNumber(r.intervalSeconds)}s (começa em {r.baseSeconds}s; cada venda encurta, até{' '}
        {r.minSeconds}s).
      </p>
    </section>
  );
}

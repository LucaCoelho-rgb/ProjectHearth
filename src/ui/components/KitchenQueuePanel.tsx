import type { KitchenQueueView } from '../../core';
import { RARITY_TEXT } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';

interface Props {
  queue: KitchenQueueView;
  onCancel: (index: number) => void;
}

export function KitchenQueuePanel({ queue, onCancel }: Props) {
  const drink = queue.id === 'drink';
  return (
    <section className="rounded border border-neutral-400 p-4" data-kitchen-queue={queue.id}>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-bold">
          <Icon name={drink ? 'basicos/bebidas' : 'upgrades/fogao'} />{' '}
          {drink ? 'Preparando bebidas' : 'No fogo: pratos'}
          <span className="ml-2 text-xs font-normal opacity-70">
            {queue.lines} {queue.lines === 1 ? 'por vez' : 'ao mesmo tempo'}
          </span>
        </h2>
        <span className="text-sm tabular-nums opacity-70">
          {queue.orders.length}/{queue.limit} pedidos
          {queue.orders.length > 0 && <> · tudo pronto em {queue.totalSecondsLeft}s</>}
        </span>
      </div>
      {queue.orders.length === 0 ? (
        <p className="text-sm opacity-60">
          {drink ? 'Nenhuma bebida sendo preparada.' : 'Nada sendo preparado. Peça um prato nas receitas.'}
        </p>
      ) : (
        <ol className="space-y-1 text-sm">
          {queue.orders.map((o) => (
            <li key={o.index} className="flex items-center justify-between gap-2" data-order={o.index}>
              <span>
                {o.cooking ? '🔥' : '⏳'} <Icon name={icon.recipe(o.recipeId)} className={RARITY_TEXT[o.rarity]} />{' '}
                {o.name} <span className={RARITY_TEXT[o.rarity]}>({o.rarityName})</span>
                <span className="ml-2 tabular-nums opacity-70">
                  {o.waitingSpace ? 'pronto, sem espaço no estoque' : `${o.secondsLeft}s`}
                </span>
              </span>
              <button
                type="button"
                title="Cancelar e devolver os ingredientes"
                onClick={() => onCancel(o.index)}
                className="rounded border border-red-500 px-1 text-xs text-red-700 hover:bg-red-50"
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

import type { UpgradeView } from '../../core';
import type { UpgradeId } from '../../data/upgrades';
import { Icon } from '../Icon';
import { icon } from '../icons';
import { formatNumber } from '../format';

interface Props {
  upgrades: UpgradeView[];
  onBuy: (upgradeId: UpgradeId) => void;
}

const BLOCKERS = { max: 'nível máximo', night: 'só de Dia', gold: 'ouro insuficiente' } as const;

/** Melhorias permanentes da taverna, compradas com ouro de Dia. */
export function UpgradesPanel({ upgrades, onBuy }: Props) {
  return (
    <section className="rounded border border-neutral-400 p-4" data-upgrades>
      <h2 className="mb-2 font-bold">
        <Icon name="basicos/melhorias" /> Melhorias da taverna
      </h2>
      <ul className="space-y-2">
        {upgrades.map((u) => (
          <li key={u.id} className="flex items-center justify-between gap-2 text-sm" data-upgrade={u.id}>
            <span>
              <Icon name={icon.upgrade(u.id)} size={18} /> <b>{u.name}</b>{' '}
              <span className="tabular-nums opacity-70">
                {Number.isFinite(u.maxLevel) ? `${u.level}/${u.maxLevel}` : `nível ${u.level}`}
              </span>
              <span className="block text-xs opacity-70">{u.text}</span>
            </span>
            <span className="flex items-center gap-2">
              {u.blocker && u.blocker !== 'max' && <span className="text-xs opacity-60">{BLOCKERS[u.blocker]}</span>}
              <button
                type="button"
                disabled={!u.canBuy}
                onClick={() => onBuy(u.id)}
                className="whitespace-nowrap rounded border border-neutral-600 bg-white px-2 py-0.5 hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {u.cost === null ? (
                  'Máximo'
                ) : (
                  <>
                    Melhorar ({formatNumber(u.cost)}{' '}
                    <Icon name="basicos/ouro" className="text-yellow-600" title="Ouro" />)
                  </>
                )}
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

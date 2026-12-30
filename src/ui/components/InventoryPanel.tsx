import { useState } from 'react';
import type { InventoryView } from '../../core';
import { RARITY_CLASSES, RARITY_TEXT, formatNumber } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';

interface Props {
  inventory: InventoryView;
  /** Sem `quantity`, descarta a pilha inteira. */
  onDiscard: (slotIndex: number, quantity?: number) => void;
  /** Sobe 1 nível do equipamento do slot. */
  onUpgradeGear: (slotIndex: number) => void;
}

export function InventoryPanel({ inventory, onDiscard, onUpgradeGear }: Props) {
  // Guarda o item, não só o slot: se outro item ocupar o lugar, a confirmação não vale para ele.
  const [confirm, setConfirm] = useState<string | null>(null);
  const full = inventory.used >= inventory.capacity;
  return (
    <section className="rounded border border-neutral-400 p-4">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-bold">
          <Icon name="basicos/estoque" /> Estoque
        </h2>
        <span className={`text-sm tabular-nums ${full ? 'font-bold text-red-700' : 'opacity-70'}`}>
          {inventory.used}/{inventory.capacity} slots
          {inventory.itemsLost > 0 && <> · {inventory.itemsLost} perdidos</>}
        </span>
      </div>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.75rem,1fr))] gap-2">
        {inventory.slots.map((slot, i) => {
          if (!slot)
            return <li key={i} data-slot={i} className="min-h-20 rounded border border-dashed border-neutral-300" />;
          const id = `${slot.index}:${slot.itemId}:${slot.rarity}:${slot.gear?.level ?? ''}`;
          const confirming = confirm === id;
          return (
            <li
              key={i}
              data-slot={i}
              data-item={slot.itemId}
              data-rarity={slot.rarity}
              className={`flex min-h-20 flex-col justify-between rounded border-2 p-1 text-xs ${RARITY_CLASSES[slot.rarity]}`}
            >
              <div>
                <div className={`flex items-center gap-1 font-bold ${RARITY_TEXT[slot.rarity]}`}>
                  <Icon name={icon.item(slot.itemId)} size={20} />
                </div>
                <div className="font-bold">{slot.name}</div>
                <div className={RARITY_TEXT[slot.rarity]}>{slot.rarityName}</div>
                {slot.tags.length > 0 && <div className="opacity-60">{slot.tags.join(', ')}</div>}
                {slot.gear && (
                  <div data-gear>
                    <div className="opacity-70">
                      {slot.gear.slotName} · Nv {slot.gear.level}
                    </div>
                    {slot.gear.bonuses.map((b) => (
                      <div key={b.stat} className="tabular-nums">
                        +{formatNumber(b.value)} {b.name}
                      </div>
                    ))}
                    <button
                      type="button"
                      disabled={!slot.gear.canUpgrade}
                      onClick={() => onUpgradeGear(slot.index)}
                      title="Sobe 1 nível do item (só de Dia)"
                      className="mt-1 rounded border border-neutral-500 px-1 hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                      data-upgrade-gear={slot.index}
                    >
                      <Icon name="basicos/melhorar_item" size={12} /> Melhorar ({formatNumber(slot.gear.upgradeCost)}g)
                    </button>
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between">
                {/* Confirmando, o botão ocupa a linha toda: o cartão é estreito. */}
                {!confirming && (
                  <span className="tabular-nums">
                    {slot.gear ? (
                      <span className="opacity-50">equipamento</span>
                    ) : (
                      <>
                        ×{slot.quantity}
                        <span className="opacity-50">/{inventory.maxStack}</span>
                      </>
                    )}
                  </span>
                )}
                <span className="flex gap-1">
                  {!slot.gear && !confirming && (
                    <button
                      type="button"
                      title="Descartar 1"
                      onClick={() => onDiscard(slot.index, 1)}
                      className="rounded border border-neutral-500 px-1 hover:bg-white"
                    >
                      −1
                    </button>
                  )}
                  <button
                    type="button"
                    title={slot.gear ? 'Descartar o equipamento' : 'Descartar a pilha'}
                    onClick={() => (confirming ? (onDiscard(slot.index), setConfirm(null)) : setConfirm(id))}
                    onBlur={() => setConfirm(null)}
                    className={`rounded border px-1 ${
                      confirming ? 'border-red-700 bg-red-600 text-white' : 'border-red-500 text-red-700 hover:bg-white'
                    }`}
                  >
                    {confirming ? 'Confirmar?' : '✕'}
                  </button>
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

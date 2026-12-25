import { useEffect } from 'react';
import type { GearItemView, HeroEquipmentView } from '../../core';
import type { GearSlotId } from '../../data/equipment';
import { RARITY_CLASSES, RARITY_TEXT, formatNumber } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';

interface Props {
  equipment: HeroEquipmentView;
  /** Equipa o item do slot `slotIndex` do estoque. */
  onEquip: (slotIndex: number) => void;
  onUnequip: (slot: GearSlotId) => void;
  onClose: () => void;
}

function ItemLine({ item }: { item: GearItemView }) {
  return (
    <span className="flex items-start gap-2">
      <Icon name={icon.item(item.itemId)} size={20} className={`shrink-0 ${RARITY_TEXT[item.rarity]}`} />
      <span>
        <b>{item.name}</b> <span className={RARITY_TEXT[item.rarity]}>{item.rarityName}</span> · Nv {item.level}
        <br />
        <span className="tabular-nums opacity-80">
          {item.bonuses.map((b) => `+${formatNumber(b.value)} ${b.name}`).join(' · ')}
        </span>
      </span>
    </span>
  );
}

/** Equipamentos de um herói: os 3 slots, o que está equipado e os itens do estoque que servem. */
export function EquipmentPanel({ equipment, onEquip, onUnequip, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Equipamentos de ${equipment.name}`}
        className={`max-h-full w-full max-w-2xl overflow-y-auto rounded border-2 p-4 ${RARITY_CLASSES[equipment.rarity]}`}
        onClick={(e) => e.stopPropagation()}
        data-equipment={equipment.heroId}
      >
        <div className="mb-2 flex items-start justify-between gap-2">
          <h2 className="text-base">
            <Icon name={icon.heroClass(equipment.classId)} size={20} className={RARITY_TEXT[equipment.rarity]} />{' '}
            <b>Equipamentos de {equipment.name}</b> · {equipment.className}{' '}
            <span className="ml-1 text-sm whitespace-nowrap">
              <Icon name="status/nivel" size={12} /> Nv. {equipment.level}
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-neutral-600 bg-white px-2 py-0.5 text-sm hover:bg-neutral-200"
          >
            Fechar
          </button>
        </div>
        <p className="mb-2 text-xs opacity-70">
          Equipar e tirar só de Dia. Trocar devolve o item antigo ao mesmo lugar do estoque; tirar precisa de um slot
          livre. Ao dispensar o herói, os itens voltam ao estoque, então precisa haver espaço para eles.
          {!equipment.canChange && <b className="ml-1 text-red-700">Agora é Noite.</b>}
        </p>
        <div className="space-y-2">
          {equipment.slots.map((s) => (
            <div
              key={s.slot}
              className="rounded border border-neutral-300 bg-white/60 p-2 text-sm"
              data-gear-slot={s.slot}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <b>{s.slotName}</b>
                {s.item && (
                  <button
                    type="button"
                    disabled={!s.canUnequip}
                    onClick={() => onUnequip(s.slot)}
                    title={!equipment.canChange ? 'só de Dia' : equipment.inventoryFull ? 'estoque cheio' : undefined}
                    className="rounded border border-neutral-600 bg-white px-2 py-0.5 text-xs hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Tirar
                  </button>
                )}
              </div>
              {s.item ? <ItemLine item={s.item} /> : <span className="text-xs opacity-60">Vazio</span>}
              {s.candidates.length > 0 && (
                <div className="mt-2 border-t border-neutral-200 pt-1">
                  <div className="text-xs opacity-60">No estoque:</div>
                  <ul className="mt-1 space-y-1">
                    {s.candidates.map((c) => (
                      <li key={c.slotIndex} className="flex items-center justify-between gap-2">
                        <ItemLine item={c} />
                        <button
                          type="button"
                          disabled={!equipment.canChange}
                          onClick={() => onEquip(c.slotIndex)}
                          className="shrink-0 rounded border border-neutral-600 bg-white px-2 py-0.5 text-xs hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
                          data-equip={c.slotIndex}
                        >
                          {s.item ? 'Trocar' : 'Equipar'}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

import type { MenuView } from '../../core';
import type { RarityId } from '../../data/rarities';
import type { RecipeId } from '../../data/recipes';
import { Icon } from '../Icon';
import { icon } from '../icons';
import { formatNumber } from '../format';

interface Props {
  menu: MenuView;
  onSetSlot: (slotIndex: number, recipeId: RecipeId | null) => void;
  onSetPrice: (slotIndex: number, rarity: RarityId, price: number) => void;
}

const percent = (v: number) => `${Math.round(v * 100)}%`;

/** Uma seção do cardápio (pratos ou bebidas): o que está em cada slot e o preço. */
export function MenuPanel({ menu, onSetSlot, onSetPrice }: Props) {
  const drink = menu.section === 'drink';
  const noun = drink ? 'Bebida' : 'Prato';
  const button =
    'rounded border border-neutral-600 px-2 hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <section className="rounded border border-neutral-400 p-4" data-menu={menu.section}>
      <h2 className="mb-2 font-bold">
        <Icon name={drink ? 'basicos/bebidas' : 'basicos/cardapio'} /> Cardápio: {drink ? 'Bebidas' : 'Pratos'}
      </h2>
      <ul className="space-y-3">
        {menu.slots.map((slot) => {
          const taken = new Set(menu.slots.filter((s) => s.index !== slot.index).map((s) => s.recipeId));
          return (
            <li key={slot.index} data-menu-slot={slot.index} className="rounded border border-neutral-300 p-2 text-sm">
              <div className="flex items-center gap-2">
                <Icon
                  name={slot.recipeId ? icon.recipe(slot.recipeId) : drink ? 'basicos/bebidas' : 'basicos/cardapio'}
                  size={20}
                  className={slot.recipeId ? '' : 'opacity-30'}
                />
                <select
                  aria-label={`${noun} do slot ${slot.index + 1}`}
                  value={slot.recipeId ?? ''}
                  onChange={(e) => onSetSlot(slot.index, (e.target.value || null) as RecipeId | null)}
                  className="w-full rounded border border-neutral-400 p-1"
                >
                  <option value="">— slot {slot.index + 1} vazio —</option>
                  {menu.choices
                    // Só itens prontos podem entrar; o atual do slot fica na lista mesmo sem estoque.
                    .filter((c) => !taken.has(c.recipeId) && (c.inStock > 0 || c.recipeId === slot.recipeId))
                    .map((c) => (
                      <option key={c.recipeId} value={c.recipeId}>
                        {c.name} ({c.inStock} {c.inStock === 1 ? 'pronto' : 'prontos'})
                      </option>
                    ))}
                </select>
              </div>
              {slot.recipeId && (
                <div className="mt-1 space-y-1">
                  {slot.prices.map((p) => {
                    const step = (delta: number) => (
                      <button
                        key={delta}
                        type="button"
                        className={button}
                        aria-label={`${delta < 0 ? 'Baixar' : 'Subir'} ${Math.abs(delta)}g: ${slot.name} (${p.rarityName})`}
                        disabled={delta < 0 ? p.price <= p.min : p.price >= p.max}
                        onClick={() => onSetPrice(slot.index, p.rarity, p.price + delta)}
                      >
                        {delta < 0 ? '−' : '+'}
                        {Math.abs(delta)}g
                      </button>
                    );
                    return (
                      <div key={p.rarity} data-price-rarity={p.rarity}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{p.rarityName}</span>
                          {p.steps.filter((n) => n < 0).map(step)}
                          <span className="w-10 text-center font-bold tabular-nums" data-price>
                            {formatNumber(p.price)}g
                          </span>
                          {p.steps.filter((n) => n > 0).map(step)}
                        </div>
                        <div className="text-xs">
                          recomendado {formatNumber(p.recommended)}g · chance de entrar{' '}
                          <b data-entry-chance>{percent(p.entryChance)}</b>
                          {p.received !== p.price && <> · você recebe {formatNumber(p.received)}g</>}
                        </div>
                      </div>
                    );
                  })}
                  <div className={`text-xs ${slot.inStock === 0 ? 'text-red-700' : 'opacity-70'}`}>
                    Prontos no estoque: {slot.inStock} ·{' '}
                    <span data-demand title="Cada venda do prato no dia tira 3%; volta a 100% no amanhecer">
                      demanda hoje {Math.round(slot.demand * 100)}%
                    </span>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

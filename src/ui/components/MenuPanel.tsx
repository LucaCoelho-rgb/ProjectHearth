import type { MenuView } from '../../core';
import type { RecipeId } from '../../data/recipes';
import { Icon } from '../Icon';
import { icon } from '../icons';
import { formatNumber } from '../format';

interface Props {
  menu: MenuView;
  onSetSlot: (slotIndex: number, recipeId: RecipeId | null) => void;
  onSetPrice: (slotIndex: number, priceFactor: number) => void;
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
                  <div className="flex items-center gap-2">
                    <span>Preço</span>
                    <button
                      type="button"
                      className={button}
                      aria-label="Baixar preço"
                      disabled={slot.priceFactor <= menu.priceFactor.min + 1e-9}
                      onClick={() => onSetPrice(slot.index, slot.priceFactor - menu.priceFactor.step)}
                    >
                      −
                    </button>
                    <span className="w-12 text-center tabular-nums" data-price-factor>
                      {percent(slot.priceFactor)}
                    </span>
                    <button
                      type="button"
                      className={button}
                      aria-label="Subir preço"
                      disabled={slot.priceFactor >= menu.priceFactor.max - 1e-9}
                      onClick={() => onSetPrice(slot.index, slot.priceFactor + menu.priceFactor.step)}
                    >
                      +
                    </button>
                    <span className="text-xs opacity-70">do recomendado</span>
                  </div>
                  <div className="text-xs">
                    {slot.prices.map((p) => `${p.rarityName}: ${formatNumber(p.price)}g`).join(' · ')} · chance de
                    entrar <b data-entry-chance>{percent(slot.entryChance)}</b>
                  </div>
                  <div className={`text-xs ${slot.inStock === 0 ? 'text-red-700' : 'opacity-70'}`}>
                    Prontos no estoque: {slot.inStock}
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

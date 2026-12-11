import type { MenuView, TavernView } from '../../core';
import type { RecipeId } from '../../data/recipes';
import { Icon } from '../Icon';
import { icon } from '../icons';
import { formatNumber } from '../format';

interface Props {
  menu: MenuView;
  tavern: TavernView;
  onSetSlot: (slotIndex: number, recipeId: RecipeId | null) => void;
  onSetPrice: (slotIndex: number, priceFactor: number) => void;
}

const percent = (v: number) => `${Math.round(v * 100)}%`;

export function MenuPanel({ menu, tavern, onSetSlot, onSetPrice }: Props) {
  const button =
    'rounded border border-neutral-600 px-2 hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <section className="rounded border border-neutral-400 p-4">
      <h2 className="mb-2 font-bold">
        <Icon name="basicos/cardapio" /> Cardápio e salão
      </h2>
      <ul className="space-y-3">
        {menu.slots.map((slot) => {
          const taken = new Set(menu.slots.filter((s) => s.index !== slot.index).map((s) => s.recipeId));
          return (
            <li key={slot.index} data-menu-slot={slot.index} className="rounded border border-neutral-300 p-2 text-sm">
              <div className="flex items-center gap-2">
                <Icon
                  name={slot.recipeId ? icon.recipe(slot.recipeId) : 'basicos/cardapio'}
                  size={20}
                  className={slot.recipeId ? '' : 'opacity-30'}
                />
                <select
                  aria-label={`Prato do slot ${slot.index + 1}`}
                  value={slot.recipeId ?? ''}
                  onChange={(e) => onSetSlot(slot.index, (e.target.value || null) as RecipeId | null)}
                  className="w-full rounded border border-neutral-400 p-1"
                >
                  <option value="">— slot {slot.index + 1} vazio —</option>
                  {menu.choices
                    // Só pratos prontos podem entrar; o prato atual do slot fica na lista mesmo sem estoque.
                    .filter((c) => !taken.has(c.recipeId) && (c.inStock > 0 || c.recipeId === slot.recipeId))
                    .map((c) => (
                      <option key={c.recipeId} value={c.recipeId}>
                        {c.name} ({c.inStock} prontos)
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
      <div className="mt-3 text-sm" data-tavern>
        <div>
          {tavern.nextCustomerIn === null
            ? 'Noite: nenhum cliente passa.'
            : `Próximo cliente passa em ${tavern.nextCustomerIn}s${tavern.menuHasStock ? '' : ' (sem prato pronto no cardápio, ele não entra)'}.`}
        </div>
        {tavern.diners.map((d, i) => (
          <div key={i} className="text-xs">
            <Icon name="basicos/cliente" size={12} /> Cliente comendo {d.name} ({d.rarityName}) · paga{' '}
            {formatNumber(d.price)}g em {d.secondsLeft}s
          </div>
        ))}
        <div className="text-xs opacity-70">
          Clientes: {tavern.customersServed} servidos de {tavern.customersPassed} que passaram · +
          {formatNumber(tavern.goldEarned)}g em vendas
        </div>
      </div>
    </section>
  );
}

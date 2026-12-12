import type { RecipeView } from '../../core';
import type { RarityId } from '../../data/rarities';
import type { RecipeId } from '../../data/recipes';
import { RARITY_CLASSES, RARITY_TEXT, formatNumber } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';

interface Props {
  title: string;
  iconName: string;
  recipes: RecipeView[];
  onCook: (recipeId: RecipeId, rarity: RarityId, times: number) => void;
}

const BLOCKERS = {
  'missing-ingredients': 'faltam ingredientes',
  'queue-full': 'fila cheia',
} as const;

export function KitchenPanel({ title, iconName, recipes, onCook }: Props) {
  return (
    <section className="rounded border border-neutral-400 p-4">
      <h2 className="mb-2 font-bold">
        <Icon name={iconName} /> {title}
      </h2>
      <ul className="space-y-3">
        {recipes.map((r) => (
          <li key={r.recipeId} data-recipe={r.recipeId}>
            <div>
              <Icon name={icon.recipe(r.recipeId)} size={18} /> <span className="font-bold">{r.name}</span>
              {r.tags.length > 0 && <span className="ml-2 text-xs opacity-60">{r.tags.join(', ')}</span>}
            </div>
            <div className="mt-1 flex flex-wrap gap-2">
              {r.options.map((o) => (
                <div
                  key={o.rarity}
                  className={`flex-1 rounded border-2 p-2 text-xs ${RARITY_CLASSES[o.rarity]}`}
                  data-rarity={o.rarity}
                >
                  <div className={`font-bold ${RARITY_TEXT[o.rarity]}`}>
                    {o.rarityName}{' '}
                    <span className="font-normal opacity-70">
                      · prontos: {o.inStock} · {formatNumber(o.cookSeconds.min)}–{formatNumber(o.cookSeconds.max)}s
                    </span>
                  </div>
                  <ul>
                    {o.requirements.map((req) => (
                      <li key={req.name} className={req.have >= req.quantity ? '' : 'text-red-700'}>
                        {req.quantity}× <Icon name={icon.item(req.itemId)} size={12} /> {req.name} (
                        {req.rarityNames.join('/')}) · tem {req.have}
                      </li>
                    ))}
                  </ul>
                  <span className="mt-1 inline-flex gap-1">
                    {(o.batches.length > 0 ? o.batches : [1]).map((n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={!o.canCook}
                        onClick={() => onCook(r.recipeId, o.rarity, n)}
                        className="rounded border border-neutral-600 bg-white px-2 py-0.5 hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {n === 1 ? 'Cozinhar' : `${n}x`}
                      </button>
                    ))}
                  </span>
                  {o.blocker && <span className="ml-2 opacity-60">{BLOCKERS[o.blocker]}</span>}
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

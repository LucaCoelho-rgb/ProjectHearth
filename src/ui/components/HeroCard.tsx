import type { HeroCardView } from '../../core';
import { RARITY_CLASSES, RARITY_TEXT } from '../format';

/** Cartão de herói reaproveitado pelos painéis de visitantes e de equipe. */
export function HeroCard({ hero, children }: { hero: HeroCardView; children?: React.ReactNode }) {
  return (
    <div className={`rounded border-2 p-2 text-xs ${RARITY_CLASSES[hero.rarity]}`} data-hero={hero.id}>
      <div className="flex items-baseline justify-between gap-2">
        <span>
          <b className="text-sm">{hero.name}</b> · {hero.className}{' '}
          <span className={RARITY_TEXT[hero.rarity]}>({hero.rarityName})</span>
        </span>
        <span className="opacity-70">{hero.roleText}</span>
      </div>
      <div className="tabular-nums">
        HP {hero.stats.hp} · ATQ {hero.stats.attack} · DEF {hero.stats.defense} · VEL {hero.stats.speed}
      </div>
      <div className="opacity-70">Gosta de: {hero.likes.join(', ')}</div>
      {children}
    </div>
  );
}

import type { HeroCardView } from '../../core';
import { RARITY_CLASSES, RARITY_TEXT, formatNumber } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';

/** Cartão de herói reaproveitado pelos painéis de visitantes e de equipe. */
export function HeroCard({
  hero,
  children,
  onInspect,
}: {
  hero: HeroCardView;
  children?: React.ReactNode;
  /** Abre a ficha de stats do herói. */
  onInspect?: (heroId: number) => void;
}) {
  return (
    <div className={`rounded border-2 p-2 text-xs ${RARITY_CLASSES[hero.rarity]}`} data-hero={hero.id}>
      <div className="flex items-baseline justify-between gap-2">
        <span>
          <Icon name={icon.heroClass(hero.classId)} size={18} className={RARITY_TEXT[hero.rarity]} />{' '}
          <b className="text-sm">{hero.name}</b> · {hero.className}{' '}
          <span className={RARITY_TEXT[hero.rarity]}>({hero.rarityName})</span>{' '}
          <span className="whitespace-nowrap tabular-nums" data-level>
            <Icon name="status/nivel" size={12} title="Nível" /> Nv. {hero.level}
          </span>{' '}
          <span
            className="whitespace-nowrap tabular-nums"
            title="Potencial: média do sorteio dos atributos e da velocidade (50% = neutro)"
            data-potential
          >
            <Icon name="status/potencial" size={12} /> Potencial {hero.potentialScore}%
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-x-2 sm:flex-nowrap">
          <span className="opacity-70">{hero.roleText}</span>
          {onInspect && (
            <button
              type="button"
              onClick={() => onInspect(hero.id)}
              className="rounded border border-neutral-500 bg-white px-1.5 py-0.5 hover:bg-neutral-200"
              aria-label={`Ficha de ${hero.name}`}
            >
              <Icon name="basicos/ficha" size={12} /> Ficha
            </button>
          )}
        </span>
      </div>
      <div className="tabular-nums">
        <Icon name="status/vida" size={12} title="HP" /> {formatNumber(hero.stats.hp)} ·{' '}
        <Icon name="status/ataque" size={12} title="Ataque" /> {hero.attackRange.min}–{hero.attackRange.max} ·{' '}
        <Icon name="status/defesa" size={12} title="Defesa" /> {formatNumber(hero.stats.defense)} ·{' '}
        <Icon name="status/acao" size={12} title="Velocidade" /> {formatNumber(hero.stats.speed)}
      </div>
      <div className="opacity-70">Gosta de: {hero.likes.join(', ')}</div>
      {children}
    </div>
  );
}

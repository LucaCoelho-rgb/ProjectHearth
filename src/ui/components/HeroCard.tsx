import type { HeroCardView } from '../../core';
import { RARITY_CLASSES, RARITY_TEXT, formatNumber } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';

/** Cartão de herói reaproveitado pelos painéis de visitantes e de equipe. */
export function HeroCard({ hero, children }: { hero: HeroCardView; children?: React.ReactNode }) {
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
            title="Potencial: média do sorteio de HP, ATQ e DEF (50% = neutro)"
            data-potential
          >
            <Icon name="status/potencial" size={12} /> Potencial {hero.potentialScore}%
          </span>
        </span>
        <span className="opacity-70">{hero.roleText}</span>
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

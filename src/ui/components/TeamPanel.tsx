import { useState } from 'react';
import type { HeroesView } from '../../core';
import { HeroCard } from './HeroCard';
import { Icon } from '../Icon';
import { formatNumber, formatPercent } from '../format';

interface Props {
  heroes: HeroesView;
  onDismiss: (heroId: number) => void;
  onRevive: (heroId: number) => void;
  /** Sobe (−1) ou desce (1) o herói na ordem da equipe. */
  onMove: (heroId: number, direction: -1 | 1) => void;
  /** Abre a ficha de stats do herói. */
  onInspect: (heroId: number) => void;
  /** Abre a árvore de talentos do herói. */
  onTalents: (heroId: number) => void;
  /** Abre o painel de equipamentos do herói. */
  onEquip: (heroId: number) => void;
}

const DISMISS_BLOCKERS = {
  night: { label: 'Dispensar (só de Dia)', title: 'À Noite, o herói fica na equipe até o amanhecer' },
  space: { label: 'Dispensar (sem espaço)', title: 'Libere espaço no estoque para os itens equipados' },
} as const;

export function TeamPanel({ heroes, onDismiss, onRevive, onMove, onInspect, onTalents, onEquip }: Props) {
  const [confirm, setConfirm] = useState<number | null>(null);
  return (
    <section className="rounded border border-neutral-400 p-4" data-team>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-bold">
          <Icon name="funcoes/tank" /> Equipe de defesa
        </h2>
        <span className="text-sm tabular-nums opacity-70">
          {heroes.team.length}/{heroes.teamLimit} heróis
        </span>
      </div>
      {heroes.team.length > 0 && (
        <p className="mb-2 text-xs opacity-70">
          Na virada para a noite: {heroes.upkeep.dishes} prato(s) com a tag de cada herói de pé
          {heroes.upkeep.gold > 0 ? ` e ${formatNumber(heroes.upkeep.gold)} de ouro` : ''}. Sem isso, o herói luta com
          fome ({formatPercent(heroes.hungryAttackPercent)} de ataque).
        </p>
      )}
      {heroes.team.length > 1 && (
        <p className="mb-2 text-xs opacity-70">
          A ordem define o tank: o 1º Paladino ou Druida de pé atrai os ataques (menos o Druida com Espírito do Tigre).
          Sem tank, os inimigos batem em quem está mais acima. Reordene de Dia com ↑ e ↓.
        </p>
      )}
      {heroes.team.length === 0 ? (
        <p className="text-sm opacity-60">Ninguém recrutado ainda. Sirva um prato que um herói goste e recrute.</p>
      ) : (
        <ul className="space-y-2">
          {heroes.team.map((h, i) => (
            <li key={h.id} className="flex items-stretch gap-1">
              <div className="flex flex-col justify-center gap-1" aria-label={`Posição ${i + 1}`}>
                <button
                  type="button"
                  disabled={!h.canMoveUp}
                  onClick={() => onMove(h.id, -1)}
                  aria-label={`Subir ${h.name}`}
                  className="rounded border border-neutral-500 px-1.5 leading-tight hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  ↑
                </button>
                <span className="text-center text-xs tabular-nums opacity-60">{i + 1}</span>
                <button
                  type="button"
                  disabled={!h.canMoveDown}
                  onClick={() => onMove(h.id, 1)}
                  aria-label={`Descer ${h.name}`}
                  className="rounded border border-neutral-500 px-1.5 leading-tight hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  ↓
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <HeroCard hero={h} onInspect={onInspect}>
                  <div className="mt-1 flex items-center gap-2 tabular-nums" data-xp>
                    <Icon name="status/experiencia" size={12} className="text-violet-700" title="Experiência" />
                    <div className="h-1.5 flex-1 overflow-hidden rounded bg-neutral-200">
                      <div
                        className="h-full bg-violet-600"
                        style={{ width: `${Math.min(100, (h.xp / h.xpToNext) * 100)}%` }}
                      />
                    </div>
                    <span className="opacity-70">
                      {formatNumber(h.xp)}/{formatNumber(h.xpToNext)} XP
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 sm:flex-nowrap">
                    <span>
                      {h.dead ? (
                        <b className="text-red-700">Caído em combate: não luta até ser revivido</b>
                      ) : h.hungry ? (
                        <b className="text-red-700">
                          Com fome esta noite ({formatPercent(heroes.hungryAttackPercent)} de ataque)
                        </b>
                      ) : h.mealCredit ? (
                        'Comeu na visita: a 1ª noite já está paga'
                      ) : heroes.isDay ? (
                        'Precisa de 1 prato à noite'
                      ) : (
                        'Alimentado'
                      )}
                      {h.isMainTank && (
                        <b className="ml-1 text-sky-800" data-main-tank>
                          · <Icon name="funcoes/tank" size={12} /> Tank
                        </b>
                      )}
                      {h.goldUpkeep > 0 && (
                        <span className="opacity-70"> · manutenção {formatNumber(h.goldUpkeep)} ouro/dia</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTalents(h.id)}
                      className={`rounded border px-2 py-0.5 hover:bg-neutral-200 ${
                        h.talentPoints > 0
                          ? 'border-violet-600 bg-violet-50 text-violet-800'
                          : 'border-neutral-600 bg-white'
                      }`}
                      data-talents-button
                    >
                      <Icon name="basicos/talentos" size={12} /> Talentos
                      {h.talentPoints > 0 && ` (${h.talentPoints})`}
                    </button>
                    <button
                      type="button"
                      onClick={() => onEquip(h.id)}
                      className="rounded border border-neutral-600 bg-white px-2 py-0.5 hover:bg-neutral-200"
                      data-equip-button
                    >
                      <Icon name="basicos/equipamento" size={12} /> Equipar ({h.equippedCount}/3)
                    </button>
                    {h.dead && (
                      <button
                        type="button"
                        disabled={!h.canRevive}
                        onClick={() => onRevive(h.id)}
                        className="rounded border border-neutral-600 bg-white px-2 py-0.5 hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Icon name="basicos/reviver" size={12} /> Reviver ({formatNumber(h.reviveCost)}{' '}
                        <Icon name="basicos/ouro" className="text-yellow-600" title="Ouro" />)
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={h.dismissBlocker !== null}
                      title={h.dismissBlocker ? DISMISS_BLOCKERS[h.dismissBlocker].title : undefined}
                      onClick={() => (confirm === h.id ? (onDismiss(h.id), setConfirm(null)) : setConfirm(h.id))}
                      onBlur={() => setConfirm(null)}
                      className="rounded border border-red-500 px-2 py-0.5 text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {h.dismissBlocker
                        ? DISMISS_BLOCKERS[h.dismissBlocker].label
                        : confirm === h.id
                          ? 'Confirmar?'
                          : 'Dispensar'}
                    </button>
                  </div>
                </HeroCard>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

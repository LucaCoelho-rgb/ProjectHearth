import type { DefenseView } from '../../core';
import { RARITY_TEXT, formatNumber } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';

interface Props {
  defense: DefenseView;
  onRepair: (fraction: number) => void;
}

const REPAIR_BLOCKERS = { night: 'só de Dia', gold: 'ouro insuficiente', full: 'taverna inteira' } as const;

/** HP da taverna, quem vem na próxima noite e o relatório da última. */
export function DefensePanel({ defense, onRepair }: Props) {
  const pct = defense.tavernMaxHp > 0 ? defense.tavernHp / defense.tavernMaxHp : 0;
  const r = defense.lastReport;
  return (
    <section className="rounded border border-neutral-400 p-4" data-defense>
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="font-bold">
          <Icon name="basicos/taverna" /> Defesa da taverna
        </h2>
        <span className="text-sm opacity-70">{defense.nightsSurvived} noite(s) sobrevivida(s)</span>
      </div>
      <div className="flex items-center gap-2 text-sm tabular-nums">
        <Icon name="status/vida" className="text-red-600" title="HP" />
        <div className="h-3 flex-1 overflow-hidden rounded bg-neutral-200">
          <div
            className={`h-full ${pct > 0.5 ? 'bg-green-600' : pct > 0.25 ? 'bg-amber-500' : 'bg-red-600'}`}
            style={{ width: `${pct * 100}%` }}
          />
        </div>
        <span data-tavern-hp>
          {formatNumber(defense.tavernHp)}/{formatNumber(defense.tavernMaxHp)}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        {defense.repair.map((option) => (
          <button
            key={option.fraction}
            type="button"
            disabled={!option.canRepair}
            onClick={() => onRepair(option.fraction)}
            title={option.blocker ? REPAIR_BLOCKERS[option.blocker] : undefined}
            className="rounded border border-neutral-600 bg-white px-2 py-0.5 hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon name="basicos/reparar" size={12} />{' '}
            {option.fraction >= 1 ? 'Reparar tudo' : `Reparar ${Math.round(option.fraction * 100)}%`}
            {option.amount > 0 && ` (+${formatNumber(option.amount)} HP, ${formatNumber(option.cost)} Ouro)`}
          </button>
        ))}
        {defense.repair[0]?.blocker === 'night' && <span className="text-xs opacity-60">reparo só de Dia</span>}
      </div>
      {defense.penalty > 0.005 && (
        <p className="mt-1 text-xs text-red-700" data-penalty>
          Taverna danificada: vendas e chance de herói −{Math.round(defense.penalty * 100)}%.
        </p>
      )}
      {defense.damageReduction > 0 && (
        <p className="text-xs opacity-70">Reforço: −{Math.round(defense.damageReduction * 100)}% do dano na taverna.</p>
      )}
      <p className="mt-1 text-xs opacity-70">
        Golpe em herói vaza para a taverna (menos quanto maior a defesa dele). Sem heróis de pé, a taverna leva o golpe
        inteiro. HP em 0 = derrota.
      </p>
      {!defense.combat && (
        <p className="mt-2 text-sm" data-next-wave>
          <Icon name="basicos/noite" /> <b>Noite {defense.night}:</b>{' '}
          {defense.nextWave.length === 0
            ? 'ninguém à vista.'
            : defense.nextWave.map((g, i) => (
                <span key={`${g.name}-${g.rarity}`}>
                  {i > 0 && ', '}
                  {g.count}×{' '}
                  <span className={RARITY_TEXT[g.rarity]}>
                    <Icon name={icon.enemy(g.enemyId)} /> {g.name}
                  </span>
                  {g.boss && ' (chefe)'}
                </span>
              ))}
        </p>
      )}
      {defense.nextUnlock && (
        <p className="text-xs opacity-70">
          Sobreviva à noite {defense.nextUnlock.night} para aprender {defense.nextUnlock.recipeName}.
        </p>
      )}
      {r && !defense.combat && (
        <div className="mt-2 rounded bg-neutral-100 p-2 text-xs" data-report>
          <b>
            Noite {r.night}: {r.won ? 'vitória' : 'sobreviveu'}
          </b>{' '}
          · {r.kills} inimigo(s) derrotado(s) · +{formatNumber(r.gold)} ouro
          {r.xp > 0 && ` · +${formatNumber(r.xp)} XP por herói`}
          {r.drops > 0 && ` · ${r.drops} equipamento(s)`} · taverna −{formatNumber(r.tavernDamage)} HP
          {r.dawnSurvivors > 0 && (
            <div className="text-red-700" data-dawn-survivors>
              Amanhecer: {r.dawnSurvivors} inimigo(s) sobraram e atacaram a taverna (−{formatNumber(r.dawnDamage)} HP)
            </div>
          )}
          {r.levelUps.length > 0 && (
            <div className="text-violet-700" data-level-ups>
              <Icon name="status/nivel" size={12} /> Subiu de nível:{' '}
              {r.levelUps.map((u) => `${u.name} (Nv. ${u.level})`).join(', ')}
            </div>
          )}
          {r.fallen.length > 0 && <div className="text-red-700">Caíram: {r.fallen.join(', ')}</div>}
          {r.unlocked.length > 0 && <div className="text-green-700">Receita nova: {r.unlocked.join(', ')}</div>}
        </div>
      )}
    </section>
  );
}

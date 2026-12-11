import type { DefenseView } from '../../core';
import { RARITY_TEXT } from '../format';

interface Props {
  defense: DefenseView;
}

/** HP da taverna, quem vem na próxima noite e o relatório da última. */
export function DefensePanel({ defense }: Props) {
  const pct = defense.tavernMaxHp > 0 ? defense.tavernHp / defense.tavernMaxHp : 0;
  const r = defense.lastReport;
  return (
    <section className="rounded border border-neutral-400 p-4" data-defense>
      <div className="mb-1 flex items-baseline justify-between">
        <h2 className="font-bold">Defesa da taverna</h2>
        <span className="text-sm opacity-70">{defense.nightsSurvived} noite(s) sobrevivida(s)</span>
      </div>
      <div className="flex items-center gap-2 text-sm tabular-nums">
        <span>HP</span>
        <div className="h-3 flex-1 overflow-hidden rounded bg-neutral-200">
          <div
            className={`h-full ${pct > 0.5 ? 'bg-green-600' : pct > 0.25 ? 'bg-amber-500' : 'bg-red-600'}`}
            style={{ width: `${pct * 100}%` }}
          />
        </div>
        <span data-tavern-hp>
          {defense.tavernHp}/{defense.tavernMaxHp}
        </span>
      </div>
      <p className="mt-1 text-xs opacity-70">
        Golpe em herói vaza para a taverna (menos quanto maior a defesa dele). Sem heróis de pé, a taverna leva o golpe
        inteiro. HP em 0 = derrota.
      </p>
      {!defense.combat && (
        <p className="mt-2 text-sm" data-next-wave>
          <b>Noite {defense.night}:</b>{' '}
          {defense.nextWave.length === 0
            ? 'ninguém à vista.'
            : defense.nextWave.map((g, i) => (
                <span key={`${g.name}-${g.rarity}`}>
                  {i > 0 && ', '}
                  {g.count}× <span className={RARITY_TEXT[g.rarity]}>{g.name}</span>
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
          <b>Noite {r.night}: {r.won ? 'vitória' : 'sobreviveu'}</b> · {r.kills} inimigo(s) derrotado(s) · +{r.gold} ouro
          {r.drops > 0 && ` · ${r.drops} ingrediente(s)`} · taverna −{r.tavernDamage} HP
          {r.fallen.length > 0 && <div className="text-red-700">Caíram: {r.fallen.join(', ')}</div>}
          {r.unlocked.length > 0 && <div className="text-green-700">Receita nova: {r.unlocked.join(', ')}</div>}
        </div>
      )}
    </section>
  );
}

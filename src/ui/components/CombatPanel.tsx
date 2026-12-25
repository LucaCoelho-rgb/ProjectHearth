import type { CombatantView, DefenseView } from '../../core';
import { RARITY_TEXT, formatNumber } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';
import { CombatLog } from './CombatLog';
import { DEBUG } from '../debug';

function Unit({ u }: { u: CombatantView }) {
  const hpPct = u.maxHp > 0 ? u.hp / u.maxHp : 0;
  return (
    <li className={`rounded border p-1 text-xs ${u.alive ? '' : 'opacity-40'}`} data-unit={u.uid}>
      <div className="flex justify-between gap-1">
        <span>
          <Icon
            name={u.side === 'hero' ? icon.heroClass(u.typeId, u.formId) : icon.enemy(u.typeId)}
            className={RARITY_TEXT[u.rarity]}
          />{' '}
          <b>{u.name}</b>
          {u.side === 'hero' && <span className="opacity-70"> · {u.kind}</span>}
          {u.form && <span className="text-amber-700"> ({u.form})</span>}{' '}
          <span className={RARITY_TEXT[u.rarity]}>{u.rarityName}</span>
          {u.gear > 0 && (
            <span className="ml-1" data-equipped>
              <Icon name="basicos/equipamento" size={12} title="Equipado" />
            </span>
          )}
          {DEBUG && u.potential !== null && (
            <span className="opacity-70" data-potential title="Potencial (modo debug)">
              {' '}
              · Pot. {u.potential}%
            </span>
          )}
        </span>
        <span className="tabular-nums">
          {u.alive ? `${u.hp}/${u.maxHp}` : 'caído'}
          {u.shield > 0 && <span className="text-sky-700"> +{u.shield}</span>}
          {u.regenSeconds !== null && (
            <span className="ml-1 text-green-700" data-effect="regen" title="Regeneração">
              <Icon name="habilidades/regeneracao" size={12} />
              {u.regenSeconds}s
            </span>
          )}
          {u.tauntSeconds !== null && (
            <span
              className="ml-1 text-amber-700"
              data-effect="taunt"
              title="Provocar: atrai os golpes, recebe menos dano"
            >
              <Icon name="habilidades/provocar" size={12} />
              {u.tauntSeconds}s
            </span>
          )}
          {u.bleedSeconds !== null && (
            <span className="ml-1 text-red-700" data-effect="bleed" title="Sangramento">
              <Icon name="status/sangramento" size={12} />
              {u.bleedSeconds}s
            </span>
          )}
        </span>
      </div>
      <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-neutral-200">
        <div className="h-full bg-red-600" style={{ width: `${hpPct * 100}%` }} />
      </div>
      <div className="mt-0.5 h-1 overflow-hidden rounded bg-neutral-200" title="Barra de ação">
        <div className="h-full bg-neutral-600" style={{ width: `${u.bar * 100}%` }} />
      </div>
      <div className="mt-0.5 flex justify-between opacity-70">
        <span className="tabular-nums">
          <Icon name="status/ataque" size={12} title="Ataque" /> {u.attackRange.min}–{u.attackRange.max} ·{' '}
          <Icon name="status/defesa" size={12} title="Defesa" /> {u.defense}
        </span>
        {u.special && (
          <span>
            <Icon name={icon.special(u.special.id)} size={12} /> {u.special.name} {u.special.charge}/{u.special.every}
          </span>
        )}
      </div>
    </li>
  );
}

/** Combate da noite: equipe, inimigos e registro. Só aparece à noite. */
export function CombatPanel({ defense }: { defense: DefenseView }) {
  const c = defense.combat;
  if (!c) return null;
  return (
    <section className="rounded border-2 border-indigo-400 p-4" data-combat>
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="font-bold">
          <Icon name="basicos/noite" /> Combate · Noite {c.night}
        </h2>
        <span className="text-sm opacity-70">
          {c.won ? 'Todos os inimigos derrotados!' : `${c.enemies.length} em campo · ${c.incoming} chegando`} ·{' '}
          {c.kills} derrotado(s) · +{formatNumber(c.gold)} ouro
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <h3 className="mb-1 text-sm font-bold">Equipe</h3>
          {c.heroes.length === 0 ? (
            <p className="text-xs text-red-700">Ninguém defendendo: os golpes vão direto na taverna.</p>
          ) : (
            <ul className="space-y-1">
              {c.heroes.map((u) => (
                <Unit key={u.uid} u={u} />
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="mb-1 text-sm font-bold">Inimigos</h3>
          {c.enemies.length === 0 ? (
            <p className="text-xs opacity-60">{c.won ? 'Nenhum de pé.' : 'Aguardando...'}</p>
          ) : (
            <ul className="space-y-1">
              {c.enemies.map((u) => (
                <Unit key={u.uid} u={u} />
              ))}
            </ul>
          )}
        </div>
      </div>
      <CombatLog lines={c.log} />
    </section>
  );
}

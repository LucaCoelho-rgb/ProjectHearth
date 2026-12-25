import type { TalentPathView, TalentTreeView, TalentView } from '../../core';
import { RARITY_TEXT, formatNumber } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';
import { Modal } from './Modal';

interface Props {
  tree: TalentTreeView;
  onLearn: (talentId: string) => void;
  onRespec: () => void;
  onClose: () => void;
}

const BLOCKERS = {
  points: 'sem ponto livre',
  row: 'fileira fechada',
  night: 'só de Dia',
} as const;

const RESPEC_BLOCKERS = { night: 'só de Dia', gold: 'ouro insuficiente', 'none-learned': 'nenhum talento' } as const;

function Talent({ talent, onLearn }: { talent: TalentView; onLearn: (id: string) => void }) {
  const tone = talent.learned
    ? 'border-violet-600 bg-violet-50'
    : talent.canLearn
      ? 'border-neutral-600 bg-white hover:bg-neutral-100'
      : 'border-neutral-300 bg-white opacity-50';
  return (
    <button
      type="button"
      disabled={!talent.canLearn}
      onClick={() => onLearn(talent.id)}
      title={talent.blocker ? BLOCKERS[talent.blocker] : undefined}
      className={`flex w-full items-start gap-2 rounded border p-2 text-left text-xs disabled:cursor-not-allowed ${tone}`}
      data-talent={talent.id}
      aria-pressed={talent.learned}
    >
      <Icon
        name={icon.talent(talent.id)}
        size={22}
        className={talent.learned ? 'shrink-0 text-violet-700' : 'shrink-0'}
      />
      <span>
        <b>{talent.name}</b>
        {talent.learned && <span className="ml-1 text-violet-700">· aprendido</span>}
        <br />
        <span className="opacity-80">{talent.text}</span>
      </span>
    </button>
  );
}

function Path({ path, onLearn }: { path: TalentPathView; onLearn: (id: string) => void }) {
  return (
    <div className="rounded border border-neutral-300 bg-white/60 p-2" data-path={path.id}>
      <div className="mb-1 flex items-baseline justify-between">
        <b>{path.name}</b>
        <span className="text-xs opacity-70">
          {path.style} · {path.spent} ponto(s)
        </span>
      </div>
      <div className="space-y-2">
        {path.rows.map((row) => (
          <div key={row.row}>
            <div className="text-xs opacity-60">
              Fileira {row.row}
              {row.row === 3 && ' (talento final)'}
              {!row.unlocked && ` · abre com ${row.unlockAt} pontos em ${path.name}`}
            </div>
            <div className="mt-1 grid gap-1">
              {row.talents.map((t) => (
                <Talent key={t.id} talent={t} onLearn={onLearn} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Árvore de talentos de um herói da equipe: dois caminhos, três fileiras e o respec. */
export function TalentPanel({ tree, onLearn, onRespec, onClose }: Props) {
  return (
    <Modal
      label={`Talentos de ${tree.name}`}
      title={
        <>
          <Icon name={icon.heroClass(tree.classId)} size={20} className={RARITY_TEXT[tree.rarity]} />{' '}
          <b>Talentos de {tree.name}</b> · {tree.className}{' '}
          <span className="ml-1 text-sm whitespace-nowrap">
            <Icon name="status/nivel" size={12} /> Nv. {tree.level}
          </span>
        </>
      }
      rarity={tree.rarity}
      width="max-w-3xl"
      onClose={onClose}
      data-talent-tree={tree.heroId}
    >
      <p className="mb-2 text-sm" data-talent-points>
        <b className={tree.pointsFree > 0 ? 'text-violet-700' : ''}>{tree.pointsFree} ponto(s) livre(s)</b>{' '}
        <span className="text-xs opacity-70">
          · 1 ponto a cada {tree.levelsPerPoint} níveis (próximo no nível {tree.nextPointLevel}) · aprender só de Dia
        </span>
      </p>
      <div className="grid gap-2 md:grid-cols-2">
        {tree.paths.map((p) => (
          <Path key={p.id} path={p} onLearn={onLearn} />
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2 text-sm">
        <button
          type="button"
          disabled={!tree.respec.canRespec}
          onClick={onRespec}
          title={tree.respec.blocker ? RESPEC_BLOCKERS[tree.respec.blocker] : undefined}
          className="rounded border border-neutral-600 bg-white px-2 py-0.5 hover:bg-neutral-200 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Refazer talentos ({formatNumber(tree.respec.cost)}{' '}
          <Icon name="basicos/ouro" className="text-yellow-600" title="Ouro" />)
        </button>
        <span className="text-xs opacity-70">
          Devolve todos os pontos. Custa {formatNumber(tree.respec.costPerPoint)} de ouro por ponto gasto.
        </span>
      </div>
    </Modal>
  );
}

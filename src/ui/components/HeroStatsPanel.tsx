import type { HeroSheetView, StatSheetLine, StatSheetRow } from '../../core';
import { RARITY_TEXT, formatPercent } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';
import { Modal } from './Modal';

interface Props {
  sheet: HeroSheetView;
  onClose: () => void;
}

const STAT_ICONS: Record<string, string> = {
  hp: 'status/vida',
  attack: 'status/ataque',
  defense: 'status/defesa',
  speed: 'status/acao',
  strength: 'status/forca',
  constitution: 'status/constituicao',
  agility: 'status/agilidade',
};

const fmt = (v: number, decimals: number) =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

function signed(v: number, decimals: number) {
  const r = Number(v.toFixed(decimals));
  if (r === 0) return fmt(0, decimals);
  return `${r > 0 ? '+' : '−'}${fmt(Math.abs(r), decimals)}`;
}

function Line({ line, decimals }: { line: StatSheetLine; decimals: number }) {
  const muted = line.amount === null || (line.source !== 'base' && Math.abs(line.amount) < 1e-9);
  const tone =
    line.source === 'base' || line.amount === null || Math.abs(line.amount) < 1e-9
      ? ''
      : line.amount > 0
        ? 'text-green-700'
        : 'text-red-700';
  return (
    <tr className={muted ? 'opacity-40' : ''} data-source={line.source}>
      <td className="py-0.5 pr-2">{line.name}</td>
      <td className="py-0.5 pr-2 text-right opacity-70">
        {line.percent !== null && line.amount !== null && Math.abs(line.percent) > 1e-9
          ? formatPercent(line.percent)
          : ''}
      </td>
      <td className={`py-0.5 text-right ${tone}`}>
        {line.amount === null
          ? 'não se aplica'
          : line.source === 'base'
            ? fmt(line.amount, decimals)
            : signed(line.amount, decimals)}
      </td>
    </tr>
  );
}

function StatBlock({ row, crit }: { row: StatSheetRow; crit: HeroSheetView['crit'] }) {
  return (
    <div className="rounded border border-neutral-300 bg-white p-2" data-stat={row.stat}>
      <div className="mb-1 flex items-baseline justify-between font-bold">
        <span>
          <Icon name={STAT_ICONS[row.stat] ?? 'status/acao'} size={14} /> {row.name}
        </span>
        <span className="tabular-nums" data-final>
          {fmt(row.final, row.decimals)}
        </span>
      </div>
      <table className="w-full text-xs tabular-nums">
        <tbody>
          {row.lines.map((l) => (
            <Line key={l.source} line={l} decimals={row.decimals} />
          ))}
        </tbody>
      </table>
      {row.stat === 'agility' && (
        <p className="mt-1 text-xs" data-crit>
          Crítico: {Math.round(crit.chance * 100)}% de chance, {Math.round(crit.damage * 100)}% de dano
        </p>
      )}
    </div>
  );
}

/** Ficha de stats do herói: cada stat com a contribuição de cada fonte, na ordem do cálculo. */
export function HeroStatsPanel({ sheet, onClose }: Props) {
  return (
    <Modal
      label={`Ficha de ${sheet.name}`}
      title={
        <>
          <Icon name={icon.heroClass(sheet.classId)} size={20} className={RARITY_TEXT[sheet.rarity]} />{' '}
          <b>{sheet.name}</b> · {sheet.className}{' '}
          <span className={RARITY_TEXT[sheet.rarity]}>({sheet.rarityName})</span>
          <span className="ml-2 text-sm sm:whitespace-nowrap">
            <Icon name="status/nivel" size={12} /> Nv. {sheet.level} · <Icon name="status/potencial" size={12} />{' '}
            Potencial {sheet.potentialScore}%
          </span>
        </>
      }
      rarity={sheet.rarity}
      width="max-w-2xl"
      onClose={onClose}
      data-hero-sheet={sheet.id}
    >
      <p className="mb-2 text-xs opacity-70">
        Atributos: base da classe → Potencial → raridade → nível, itens e relíquias. HP, ATQ e DEF: base da classe e
        itens → talentos e efeitos → × atributos → fome no fim.
        {sheet.hungry && ` Com fome esta noite: ${formatPercent(sheet.hungryAttackPercent)} do ataque final.`}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {sheet.rows.map((row) => (
          <StatBlock key={row.stat} row={row} crit={sheet.crit} />
        ))}
      </div>
    </Modal>
  );
}

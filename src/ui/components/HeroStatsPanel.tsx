import { useEffect } from 'react';
import type { HeroSheetView, StatSheetLine, StatSheetRow } from '../../core';
import { RARITY_CLASSES, RARITY_TEXT } from '../format';
import { Icon } from '../Icon';
import { icon } from '../icons';

interface Props {
  sheet: HeroSheetView;
  onClose: () => void;
}

const STAT_ICONS: Record<string, string> = {
  hp: 'status/vida',
  attack: 'status/ataque',
  defense: 'status/defesa',
  speed: 'status/acao',
};

const fmt = (v: number, decimals: number) =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

function signed(v: number, decimals: number) {
  const r = Number(v.toFixed(decimals));
  if (r === 0) return fmt(0, decimals);
  return `${r > 0 ? '+' : '−'}${fmt(Math.abs(r), decimals)}`;
}

function pct(p: number) {
  const r = Math.round(p * 100);
  return `${r > 0 ? '+' : r < 0 ? '−' : ''}${Math.abs(r)}%`;
}

function Line({ line, decimals }: { line: StatSheetLine; decimals: number }) {
  const muted = !line.available || line.amount === null || (line.source !== 'base' && Math.abs(line.amount) < 1e-9);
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
        {line.percent !== null && line.amount !== null && Math.abs(line.percent) > 1e-9 ? pct(line.percent) : ''}
      </td>
      <td className={`py-0.5 text-right ${tone}`}>
        {!line.available
          ? 'em breve'
          : line.amount === null
            ? 'não se aplica'
            : line.source === 'base'
              ? fmt(line.amount, decimals)
              : signed(line.amount, decimals)}
      </td>
    </tr>
  );
}

function StatBlock({ row }: { row: StatSheetRow }) {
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
    </div>
  );
}

/** Ficha de stats do herói: cada stat com a contribuição de cada fonte, na ordem do cálculo. */
export function HeroStatsPanel({ sheet, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={`Ficha de ${sheet.name}`}
        className={`max-h-full w-full max-w-2xl overflow-y-auto rounded border-2 p-4 ${RARITY_CLASSES[sheet.rarity]}`}
        onClick={(e) => e.stopPropagation()}
        data-hero-sheet={sheet.id}
      >
        <div className="mb-2 flex items-start justify-between gap-2">
          <h2 className="text-base">
            <Icon name={icon.heroClass(sheet.classId)} size={20} className={RARITY_TEXT[sheet.rarity]} />{' '}
            <b>{sheet.name}</b> · {sheet.className}{' '}
            <span className={RARITY_TEXT[sheet.rarity]}>({sheet.rarityName})</span>
            <span className="ml-2 text-sm whitespace-nowrap">
              <Icon name="status/nivel" size={12} /> Nv. {sheet.level} · <Icon name="status/potencial" size={12} />{' '}
              Potencial {sheet.potentialScore}%
            </span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-neutral-600 bg-white px-2 py-0.5 text-sm hover:bg-neutral-200"
          >
            Fechar
          </button>
        </div>
        <p className="mb-2 text-xs opacity-70">
          Ordem do cálculo: base da classe → Potencial → raridade → nível, talentos, itens, relíquias e efeitos → fome
          no fim.
          {sheet.hungry && ' Com fome esta noite: −50% do ataque final.'}
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {sheet.rows.map((row) => (
            <StatBlock key={row.stat} row={row} />
          ))}
        </div>
      </section>
    </div>
  );
}

import type { RunSummaryView } from '../../core';
import { Icon } from '../Icon';
import { formatNumber } from '../format';

interface Props {
  summary: RunSummaryView;
  onRestart: () => void;
  onMenu: () => void;
}

/** Tela de derrota: resumo da partida, pontuação e reinício. */
export function DefeatScreen({ summary, onRestart, onMenu }: Props) {
  const w = summary.scoreRules;
  const rows: [string, number][] = [
    ['Noites sobrevividas', summary.nightsSurvived],
    ['Inimigos derrotados', summary.enemiesDefeated],
    ['Chefes derrotados', summary.bossesDefeated],
    ['Níveis da equipe (soma)', summary.teamLevels],
    ['Ouro ganho na partida', Math.floor(summary.totalGold)],
    ['Clientes servidos', summary.customersServed],
    ['Heróis recrutados', summary.heroesRecruited],
  ];
  return (
    <section className="rounded border-2 border-red-600 bg-red-50 p-6 text-red-950" role="alert" data-defeat>
      <h2 className="text-2xl font-bold">
        <Icon name="basicos/derrota" size={24} /> A taverna caiu
      </h2>
      <p className="mt-1 text-sm">Os mortos tomaram o salão. Fim da partida.</p>
      <dl className="mt-4 space-y-1 text-sm tabular-nums">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between border-b border-red-200 pb-1">
            <dt>{label}</dt>
            <dd>{formatNumber(value)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xl font-bold tabular-nums" data-score>
        <Icon name="basicos/pontuacao" size={20} /> Pontuação: {formatNumber(summary.score)}
      </p>
      <p className="text-xs opacity-70">
        Noites × {w.perNight} + inimigos × {w.perEnemy} + ouro ganho ÷ {w.goldDivisor} + chefes × {w.perBoss} + níveis
        da equipe × {w.perTeamLevel}
      </p>
      <p className="mt-3 text-lg font-bold tabular-nums" data-prestige-gained>
        <Icon name="basicos/prestigio" size={18} /> Prestígio: +{formatNumber(summary.prestigeGained)} PP
      </p>
      <p className="text-xs opacity-70">
        ⌊√(pontuação ÷ {summary.prestigeRules.scoreDivisor})⌋. Somado ao seu saldo (
        {formatNumber(summary.prestigeBalance)} → {formatNumber(summary.prestigeBalance + summary.prestigeGained)} PP)
        ao começar a próxima partida. Gaste em relíquias pelo menu.
      </p>
      <button
        type="button"
        onClick={onRestart}
        className="mt-4 rounded border border-red-700 bg-white px-4 py-2 font-bold hover:bg-red-100"
      >
        Nova partida
      </button>
      <button
        type="button"
        onClick={onMenu}
        className="mt-4 ml-2 rounded border border-red-700 px-4 py-2 hover:bg-red-100"
      >
        <Icon name="basicos/prestigio" /> Menu e relíquias
      </button>
    </section>
  );
}

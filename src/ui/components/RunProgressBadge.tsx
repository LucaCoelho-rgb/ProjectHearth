import type { RunProgressView } from '../../core';
import { formatNumber } from '../format';
import { Icon } from '../Icon';

interface Props {
  progress: RunProgressView;
}

/** Indicador discreto: pontuação da run até agora e o prestígio que ela daria se acabasse agora. */
export function RunProgressBadge({ progress }: Props) {
  return (
    <span
      className="text-xs tabular-nums opacity-75"
      data-run-progress
      title="Pontuação da run até agora e Pontos de Prestígio que ela daria se a taverna caísse agora"
    >
      <Icon name="basicos/pontuacao" size={12} /> {formatNumber(progress.score)}
      <span className="ml-2">
        <Icon name="basicos/prestigio" size={12} /> ~{formatNumber(progress.prestige)} PP
      </span>
    </span>
  );
}

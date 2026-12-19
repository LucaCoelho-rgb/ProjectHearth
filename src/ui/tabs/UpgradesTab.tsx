import { selectUpgrades } from '../../core';
import { simulationFor } from '../simulation';
import { UpgradesPanel } from '../components/UpgradesPanel';
import type { TabProps } from './types';

/** Aba Melhorias: upgrades da taverna. */
export function UpgradesTab({ snapshot, dispatch }: TabProps) {
  const config = simulationFor(snapshot);
  return (
    <UpgradesPanel
      upgrades={selectUpgrades(snapshot, config)}
      onBuy={(upgradeId) => dispatch({ type: 'buyUpgrade', upgradeId })}
    />
  );
}

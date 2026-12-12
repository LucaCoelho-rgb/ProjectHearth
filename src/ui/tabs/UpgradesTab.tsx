import { selectUpgrades } from '../../core';
import { SIMULATION } from '../../data/simulation';
import { UpgradesPanel } from '../components/UpgradesPanel';
import type { TabProps } from './types';

/** Aba Melhorias: upgrades da taverna. */
export function UpgradesTab({ snapshot, dispatch }: TabProps) {
  return (
    <UpgradesPanel
      upgrades={selectUpgrades(snapshot, SIMULATION)}
      onBuy={(upgradeId) => dispatch({ type: 'buyUpgrade', upgradeId })}
    />
  );
}

import { selectDefense, selectMenu, selectReputation, selectTavern } from '../../core';
import { SIMULATION } from '../../data/balance';
import { CombatPanel } from '../components/CombatPanel';
import { DefensePanel } from '../components/DefensePanel';
import { MenuPanel } from '../components/MenuPanel';
import { ReputationPanel } from '../components/ReputationPanel';
import type { TabProps } from './types';

/** Aba Taverna: combate, defesa, cardápio e reputação. */
export function TavernTab({ snapshot, dispatch }: TabProps) {
  const defense = selectDefense(snapshot, SIMULATION);
  return (
    <>
      <CombatPanel defense={defense} />
      <DefensePanel defense={defense} onRepair={(fraction) => dispatch({ type: 'repairTavern', fraction })} />
      <MenuPanel
        menu={selectMenu(snapshot, SIMULATION)}
        tavern={selectTavern(snapshot, SIMULATION)}
        onSetSlot={(slotIndex, recipeId) => dispatch({ type: 'setMenuSlot', slotIndex, recipeId })}
        onSetPrice={(slotIndex, priceFactor) => dispatch({ type: 'setMenuPrice', slotIndex, priceFactor })}
      />
      <ReputationPanel reputation={selectReputation(snapshot)} />
    </>
  );
}

import { selectDefense, selectMenu, selectReputation, selectService, selectTavern } from '../../core';
import { SIMULATION } from '../../data/simulation';
import { CombatPanel } from '../components/CombatPanel';
import { DefensePanel } from '../components/DefensePanel';
import { MenuPanel } from '../components/MenuPanel';
import { ReputationPanel } from '../components/ReputationPanel';
import { SalonPanel } from '../components/SalonPanel';
import { StaffPanel } from '../components/StaffPanel';
import type { TabProps } from './types';

/** Aba Taverna: combate, defesa, cardápio (pratos e bebidas), salão, atendimento e reputação. */
export function TavernTab({ snapshot, dispatch }: TabProps) {
  const defense = selectDefense(snapshot, SIMULATION);
  return (
    <>
      <CombatPanel defense={defense} />
      <DefensePanel defense={defense} onRepair={(fraction) => dispatch({ type: 'repairTavern', fraction })} />
      {(['dish', 'drink'] as const).map((section) => (
        <MenuPanel
          key={section}
          menu={selectMenu(snapshot, SIMULATION, section)}
          onSetSlot={(slotIndex, recipeId) => dispatch({ type: 'setMenuSlot', slotIndex, recipeId, section })}
          onSetPrice={(slotIndex, priceFactor) => dispatch({ type: 'setMenuPrice', slotIndex, priceFactor, section })}
        />
      ))}
      <SalonPanel tavern={selectTavern(snapshot, SIMULATION)} />
      <StaffPanel service={selectService(snapshot, SIMULATION)} onHire={() => dispatch({ type: 'hireWaiter' })} />
      <ReputationPanel reputation={selectReputation(snapshot, SIMULATION)} />
    </>
  );
}

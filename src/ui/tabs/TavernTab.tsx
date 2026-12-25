import { selectDefense, selectMenu, selectReputation, selectService, selectTavern } from '../../core';
import { simulationFor } from '../simulation';
import { CombatPanel } from '../components/CombatPanel';
import { DefensePanel } from '../components/DefensePanel';
import { MenuPanel } from '../components/MenuPanel';
import { ReputationPanel } from '../components/ReputationPanel';
import { SalonPanel } from '../components/SalonPanel';
import { StaffPanel } from '../components/StaffPanel';
import type { TabProps } from './types';

/** Aba Taverna: combate, defesa, cardápio (pratos e bebidas), salão, atendimento e reputação. */
export function TavernTab({ snapshot, dispatch }: TabProps) {
  const config = simulationFor(snapshot);
  const defense = selectDefense(snapshot, config);
  return (
    <>
      <CombatPanel defense={defense} />
      <DefensePanel defense={defense} onRepair={(fraction) => dispatch({ type: 'repairTavern', fraction })} />
      {(['dish', 'drink'] as const).map((section) => (
        <MenuPanel
          key={section}
          menu={selectMenu(snapshot, config, section)}
          onSetSlot={(slotIndex, recipeId) => dispatch({ type: 'setMenuSlot', slotIndex, recipeId, section })}
          onSetPrice={(slotIndex, rarity, price) =>
            dispatch({ type: 'setMenuPrice', slotIndex, rarity, price, section })
          }
        />
      ))}
      <SalonPanel tavern={selectTavern(snapshot, config)} />
      <StaffPanel service={selectService(snapshot, config)} onHire={() => dispatch({ type: 'hireWaiter' })} />
      <ReputationPanel reputation={selectReputation(snapshot, config)} />
    </>
  );
}

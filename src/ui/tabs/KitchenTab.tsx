import { selectInventory, selectKitchen, selectKitchenQueue } from '../../core';
import { SIMULATION } from '../../data/balance';
import { InventoryPanel } from '../components/InventoryPanel';
import { KitchenPanel } from '../components/KitchenPanel';
import { KitchenQueuePanel } from '../components/KitchenQueuePanel';
import type { TabProps } from './types';

/** Aba Cozinha: fila de preparo, receitas e estoque. */
export function KitchenTab({ snapshot, dispatch }: TabProps) {
  return (
    <>
      <KitchenQueuePanel
        queue={selectKitchenQueue(snapshot, SIMULATION)}
        onCancel={(index) => dispatch({ type: 'cancelCook', index })}
      />
      <KitchenPanel
        recipes={selectKitchen(snapshot, SIMULATION)}
        onCook={(recipeId, rarity, times) => dispatch({ type: 'cook', recipeId, rarity, times })}
      />
      <InventoryPanel
        inventory={selectInventory(snapshot, SIMULATION)}
        onDiscard={(slotIndex, quantity) => dispatch({ type: 'discardSlot', slotIndex, quantity })}
      />
    </>
  );
}

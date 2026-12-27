import { selectInventory, selectKitchen, selectKitchenQueue, type KitchenQueueId } from '../../core';
import { simulationFor } from '../simulation';
import { InventoryPanel } from '../components/InventoryPanel';
import { KitchenPanel } from '../components/KitchenPanel';
import { KitchenQueuePanel } from '../components/KitchenQueuePanel';
import type { TabProps } from './types';

const SECTIONS: { id: KitchenQueueId; title: string; iconName: string }[] = [
  { id: 'dish', title: 'Receitas: pratos', iconName: 'basicos/cozinha' },
  { id: 'drink', title: 'Receitas: bebidas', iconName: 'basicos/bebidas' },
];

/** Aba Cozinha: filas de preparo (pratos e bebidas), receitas e estoque. */
export function KitchenTab({ snapshot, dispatch }: TabProps) {
  const config = simulationFor(snapshot);
  return (
    <>
      {SECTIONS.map((s) => {
        const queue = selectKitchenQueue(snapshot, config, s.id);
        // A fila de bebidas só aparece quando há alguma bebida conhecida (ou pedido nela).
        if (s.id === 'drink' && queue.orders.length === 0 && selectKitchen(snapshot, config, s.id).length === 0)
          return null;
        return (
          <KitchenQueuePanel
            key={`q-${s.id}`}
            queue={queue}
            onCancel={(index) => dispatch({ type: 'cancelCook', index, queue: s.id })}
          />
        );
      })}
      {SECTIONS.map((s) => {
        const recipes = selectKitchen(snapshot, config, s.id);
        if (recipes.length === 0) return null;
        return (
          <KitchenPanel
            key={`r-${s.id}`}
            title={s.title}
            iconName={s.iconName}
            recipes={recipes}
            onCook={(recipeId, rarity, times) => dispatch({ type: 'cook', recipeId, rarity, times })}
          />
        );
      })}
      <InventoryPanel
        inventory={selectInventory(snapshot, config)}
        onDiscard={(slotIndex, quantity) => dispatch({ type: 'discardSlot', slotIndex, quantity })}
        onUpgradeGear={(slotIndex) => dispatch({ type: 'upgradeGear', target: { slotIndex } })}
      />
    </>
  );
}

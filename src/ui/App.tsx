import {
  selectClock,
  selectDefense,
  selectRunSummary,
  selectUpgrades,
  selectCollectionAreas,
  selectGenerators,
  selectHeroes,
  selectInventory,
  selectKitchen,
  selectKitchenQueue,
  selectMenu,
  selectTavern,
  type GameEngine,
} from '../core';
import { SIMULATION } from '../data/balance';
import { GeneratorsPanel } from './components/GeneratorsPanel';
import { InventoryPanel } from './components/InventoryPanel';
import { KitchenPanel } from './components/KitchenPanel';
import { KitchenQueuePanel } from './components/KitchenQueuePanel';
import { MenuPanel } from './components/MenuPanel';
import { TeamPanel } from './components/TeamPanel';
import { CombatPanel } from './components/CombatPanel';
import { DefeatScreen } from './components/DefeatScreen';
import { UpgradesPanel } from './components/UpgradesPanel';
import { DefensePanel } from './components/DefensePanel';
import { VisitorsPanel } from './components/VisitorsPanel';
import { SavePanel } from './components/SavePanel';
import { TabBar, type TabItem } from './components/TabBar';
import { TopBar } from './components/TopBar';
import { useGame } from './useGame';
import { useEffect, useState } from 'react';

type TabId = 'taverna' | 'cozinha' | 'coleta' | 'balcao' | 'melhorias';

const TABS: readonly TabItem<TabId>[] = [
  { id: 'taverna', icon: 'basicos/taverna', label: 'Taverna' },
  { id: 'cozinha', icon: 'basicos/cozinha', label: 'Cozinha' },
  { id: 'coleta', icon: 'basicos/coleta', label: 'Coleta' },
  { id: 'balcao', icon: 'basicos/balcao', label: 'Balcão' },
  { id: 'melhorias', icon: 'basicos/melhorias', label: 'Melhorias' },
];

export function App({ engine }: { engine: GameEngine }) {
  const { snapshot, dispatch, command } = useGame(engine);
  const clock = selectClock(snapshot, SIMULATION.clock);
  const generators = selectGenerators(snapshot, SIMULATION);
  const inventory = selectInventory(snapshot, SIMULATION);
  const kitchen = selectKitchen(snapshot, SIMULATION);
  const kitchenQueue = selectKitchenQueue(snapshot, SIMULATION);
  const menu = selectMenu(snapshot, SIMULATION);
  const tavern = selectTavern(snapshot, SIMULATION);
  const heroes = selectHeroes(snapshot, SIMULATION);
  const defense = selectDefense(snapshot, SIMULATION);
  const upgrades = selectUpgrades(snapshot, SIMULATION);
  const [tab, setTab] = useState<TabId>('taverna');

  // Ao anoitecer, leva o jogador para a Taverna, onde fica o combate.
  useEffect(() => {
    if (clock.phase === 'night') setTab('taverna');
  }, [clock.phase]);

  if (defense.defeated) {
    return (
      <main className="mx-auto min-h-screen max-w-2xl space-y-4 p-6 font-mono">
        <header>
          <h1 className="text-xl font-bold">Hearth</h1>
        </header>
        <DefeatScreen summary={selectRunSummary(snapshot)} onRestart={() => dispatch({ type: 'hardReset' })} />
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-2xl space-y-4 px-6 pb-6 font-mono">
      <TopBar
        clock={clock}
        gold={snapshot.resources.gold}
        onTogglePause={() => dispatch({ type: 'setPaused', paused: !clock.isPaused })}
        onSkipToNight={() => dispatch({ type: 'skipToNight' })}
        onSkipToDay={() => dispatch({ type: 'skipToDay' })}
      />
      <header className="flex items-baseline justify-between">
        <h1 className="text-xl font-bold">Hearth</h1>
        <p className="text-sm opacity-70">Greybox da Fase 2 · v{__APP_VERSION__}</p>
      </header>
      <TabBar tabs={TABS} active={tab} onSelect={setTab} />
      {tab === 'taverna' && (
        <>
          <CombatPanel defense={defense} />
          <DefensePanel defense={defense} onRepair={(fraction) => dispatch({ type: 'repairTavern', fraction })} />
          <MenuPanel
            menu={menu}
            tavern={tavern}
            onSetSlot={(slotIndex, recipeId) => dispatch({ type: 'setMenuSlot', slotIndex, recipeId })}
            onSetPrice={(slotIndex, priceFactor) => dispatch({ type: 'setMenuPrice', slotIndex, priceFactor })}
          />
        </>
      )}
      {tab === 'cozinha' && (
        <>
          <KitchenQueuePanel queue={kitchenQueue} onCancel={(index) => dispatch({ type: 'cancelCook', index })} />
          <KitchenPanel
            recipes={kitchen}
            onCook={(recipeId, rarity, times) => dispatch({ type: 'cook', recipeId, rarity, times })}
          />
          <InventoryPanel
            inventory={inventory}
            onDiscard={(slotIndex, quantity) => dispatch({ type: 'discardSlot', slotIndex, quantity })}
          />
        </>
      )}
      {tab === 'coleta' && (
        <GeneratorsPanel
          generators={generators}
          areas={selectCollectionAreas(snapshot, SIMULATION)}
          onBuy={(generatorId) => dispatch({ type: 'buyGenerator', generatorId })}
          onSetUnitArea={(generatorId, index, areaId) => dispatch({ type: 'setCollectorArea', generatorId, index, areaId })}
          onSetAllAreas={(areaId) => dispatch({ type: 'setAllCollectorsArea', areaId })}
        />
      )}
      {tab === 'balcao' && (
        <>
          <VisitorsPanel heroes={heroes} onRecruit={(heroId) => dispatch({ type: 'recruitHero', heroId })} />
          <TeamPanel
            heroes={heroes}
            onDismiss={(heroId) => dispatch({ type: 'dismissHero', heroId })}
            onRevive={(heroId) => dispatch({ type: 'reviveHero', heroId })}
          />
        </>
      )}
      {tab === 'melhorias' && (
        <UpgradesPanel upgrades={upgrades} onBuy={(upgradeId) => dispatch({ type: 'buyUpgrade', upgradeId })} />
      )}
      <footer className="border-t-2 border-neutral-300 pt-4">
        <SavePanel command={command} onHardReset={() => dispatch({ type: 'hardReset' })} />
      </footer>
    </main>
  );
}

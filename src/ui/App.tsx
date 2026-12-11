import { useState, type ComponentType } from 'react';
import { selectClock, selectRunSummary, type GameEngine } from '../core';
import { SIMULATION } from '../data/balance';
import { DefeatScreen } from './components/DefeatScreen';
import { SavePanel } from './components/SavePanel';
import { TabBar, type TabItem } from './components/TabBar';
import { TopBar } from './components/TopBar';
import { CollectionTab } from './tabs/CollectionTab';
import { CounterTab } from './tabs/CounterTab';
import { KitchenTab } from './tabs/KitchenTab';
import { TavernTab } from './tabs/TavernTab';
import type { TabProps } from './tabs/types';
import { UpgradesTab } from './tabs/UpgradesTab';
import { useGame } from './useGame';

type TabId = 'taverna' | 'cozinha' | 'coleta' | 'balcao' | 'melhorias';

const TABS: readonly TabItem<TabId>[] = [
  { id: 'taverna', icon: 'basicos/taverna', label: 'Taverna' },
  { id: 'cozinha', icon: 'basicos/cozinha', label: 'Cozinha' },
  { id: 'coleta', icon: 'basicos/coleta', label: 'Coleta' },
  { id: 'balcao', icon: 'basicos/balcao', label: 'Balcão' },
  { id: 'melhorias', icon: 'basicos/melhorias', label: 'Melhorias' },
];

/** Conteúdo de cada aba. Só a aba aberta é montada, então só os seletores dela rodam a cada tick. */
const TAB_CONTENT: Record<TabId, ComponentType<TabProps>> = {
  taverna: TavernTab,
  cozinha: KitchenTab,
  coleta: CollectionTab,
  balcao: CounterTab,
  melhorias: UpgradesTab,
};

export function App({ engine }: { engine: GameEngine }) {
  const { snapshot, dispatch, command } = useGame(engine);
  const clock = selectClock(snapshot, SIMULATION.clock);
  const [tab, setTab] = useState<TabId>('taverna');
  const ActiveTab = TAB_CONTENT[tab];

  // Ao anoitecer, leva o jogador para a Taverna, onde fica o combate. Ajustado durante o
  // render (padrão do React para reagir a uma mudança), sem efeito e sem render extra.
  const [seenPhase, setSeenPhase] = useState(clock.phase);
  if (clock.phase !== seenPhase) {
    setSeenPhase(clock.phase);
    if (clock.phase === 'night') setTab('taverna');
  }

  if (snapshot.defense.defeated) {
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
      <ActiveTab snapshot={snapshot} dispatch={dispatch} />
      <footer className="border-t-2 border-neutral-300 pt-4">
        <SavePanel command={command} onHardReset={() => dispatch({ type: 'hardReset' })} />
      </footer>
    </main>
  );
}

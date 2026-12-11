import { useCallback, useEffect, useState, type ComponentType } from 'react';
import {
  isPhaseAdvance,
  selectClock,
  selectPhaseTransition,
  selectRunSummary,
  selectStartMenu,
  type GameEngine,
  type PhaseTransitionView,
} from '../core';
import { LOOP, SIMULATION } from '../data/balance';
import { DefeatScreen } from './components/DefeatScreen';
import { SavePanel } from './components/SavePanel';
import { StartMenu } from './components/StartMenu';
import { TabBar, type TabItem } from './components/TabBar';
import { TopBar } from './components/TopBar';
import { TransitionOverlay } from './components/TransitionOverlay';
import { Icon } from './Icon';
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

const TRANSITION_MS = LOOP.transitionSeconds * 1000;

export function App({ engine }: { engine: GameEngine }) {
  const { snapshot, dispatch, command, setHold } = useGame(engine);
  const clock = selectClock(snapshot, SIMULATION.clock);
  const [tab, setTab] = useState<TabId>('taverna');
  const [menuOpen, setMenuOpen] = useState(true);
  const [transition, setTransition] = useState<PhaseTransitionView | null>(null);
  const ActiveTab = TAB_CONTENT[tab];

  // O menu segura o tempo de jogo enquanto estiver aberto.
  useEffect(() => setHold('menu', menuOpen), [menuOpen, setHold]);

  // Na virada de fase: aviso de transição (o engine segura o tempo pelo mesmo período) e,
  // ao anoitecer, leva o jogador para a Taverna, onde fica o combate. Ajustado durante o
  // render (padrão do React para reagir a uma mudança), sem efeito e sem render extra.
  const [seenClock, setSeenClock] = useState(snapshot.clock);
  if (snapshot.clock !== seenClock) {
    setSeenClock(snapshot.clock);
    if (isPhaseAdvance(seenClock, snapshot.clock)) {
      if (TRANSITION_MS > 0) setTransition(selectPhaseTransition(snapshot));
      if (snapshot.clock.phase === 'night') setTab('taverna');
    }
  }
  const endTransition = useCallback(() => setTransition(null), []);
  const openMenu = () => {
    setMenuOpen(true);
    window.scrollTo(0, 0);
  };

  const newGame = (reset: boolean) => {
    if (reset) dispatch({ type: 'hardReset' });
    setTransition(null);
    setTab('taverna');
    setMenuOpen(false);
  };

  const night = clock.phase === 'night' && !menuOpen;
  return (
    <div
      className={`min-h-screen transition-colors duration-700 ${night ? 'bg-slate-300' : 'bg-white'}`}
      data-theme={night ? 'night' : 'day'}
    >
      {menuOpen ? (
        <main className="mx-auto max-w-2xl px-6 pb-6 font-mono">
          <StartMenu
            view={selectStartMenu(snapshot)}
            command={command}
            onContinue={() => setMenuOpen(false)}
            onNewGame={newGame}
          />
        </main>
      ) : snapshot.defense.defeated ? (
        <main className="mx-auto max-w-2xl space-y-4 p-6 font-mono">
          <header>
            <h1 className="text-xl font-bold">Hearth</h1>
          </header>
          <DefeatScreen summary={selectRunSummary(snapshot)} onRestart={() => newGame(true)} onMenu={openMenu} />
        </main>
      ) : (
        <main className="mx-auto max-w-2xl space-y-4 px-6 pb-6 font-mono">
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
          <footer className="flex items-start gap-2 border-t-2 border-neutral-300 pt-4">
            <div className="flex-1">
              <SavePanel command={command} onHardReset={() => dispatch({ type: 'hardReset' })} />
            </div>
            <button
              type="button"
              onClick={openMenu}
              className="rounded border border-neutral-600 px-3 py-1 hover:bg-neutral-200"
            >
              <Icon name="basicos/menu" /> Menu
            </button>
          </footer>
        </main>
      )}
      {transition && !menuOpen && (
        <TransitionOverlay view={transition} durationMs={TRANSITION_MS} onDone={endTransition} />
      )}
    </div>
  );
}

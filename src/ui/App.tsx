import { useCallback, useEffect, useState, type ComponentType } from 'react';
import {
  bugReportText,
  isPhaseAdvance,
  selectDebug,
  selectClock,
  selectPhaseTransition,
  selectRunProgress,
  selectRelics,
  selectRunSummary,
  selectStartMenu,
  type GameEngine,
  type PhaseTransitionView,
} from '../core';
import { LOOP } from '../data/balance';
import { SIMULATION } from '../data/simulation';
import { DebugPanel } from './components/DebugPanel';
import { DEBUG } from './debug';
import { DefeatScreen } from './components/DefeatScreen';
import { RelicsPanel } from './components/RelicsPanel';
import { OtherTabScreen } from './components/OtherTabScreen';
import { SaveFailedNotice } from './components/SaveFailedNotice';
import { SavePanel } from './components/SavePanel';
import { StartMenu } from './components/StartMenu';
import { TabBar, type TabItem } from './components/TabBar';
import { TopBar } from './components/TopBar';
import { TransitionOverlay } from './components/TransitionOverlay';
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
  const { snapshot, saveStatus, dispatch, command, setHold, setSpeed } = useGame(engine);
  const [speed, setSpeedState] = useState(1);
  const changeSpeed = (value: number) => {
    setSpeedState(value);
    setSpeed(value);
  };
  const getReport = () => {
    const exported = command({ type: 'exportSave' });
    return bugReportText(snapshot, SIMULATION, {
      version: __APP_VERSION__,
      savedAt: new Date().toLocaleString('pt-BR'),
      save: exported.type === 'exported' ? exported.payload : '(falhou ao exportar)',
      ...(speed === 1 ? {} : { note: `velocidade ${speed}x` }),
    });
  };
  const clock = selectClock(snapshot, SIMULATION.clock);
  const [tab, setTab] = useState<TabId>('taverna');
  const [menuOpen, setMenuOpen] = useState(true);
  const [prestigeOpen, setPrestigeOpen] = useState(false);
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
  // Da derrota (ou do menu, com a run perdida ainda aberta) para as relíquias: a run fecha (vira PP)
  // e a tela de Prestígio já abre.
  const leaveDefeat = () => {
    dispatch({ type: 'newRun' });
    setPrestigeOpen(true);
    openMenu();
  };

  const newGame = (reset: boolean) => {
    if (reset) dispatch({ type: 'newRun' });
    setTransition(null);
    setTab('taverna');
    setPrestigeOpen(false);
    setMenuOpen(false);
  };

  if (saveStatus === 'other-tab') return <OtherTabScreen />;

  const night = clock.phase === 'night' && !menuOpen;
  return (
    <div
      className={`min-h-screen transition-colors duration-700 ${night ? 'bg-slate-300' : 'bg-white'}`}
      data-theme={night ? 'night' : 'day'}
    >
      {saveStatus === 'failed' && <SaveFailedNotice />}
      {menuOpen ? (
        <main className="mx-auto max-w-2xl px-6 pb-6 font-mono">
          <StartMenu
            view={selectStartMenu(snapshot, SIMULATION)}
            hasBackup={engine.hasBackup()}
            command={command}
            onContinue={() => {
              setPrestigeOpen(false);
              setMenuOpen(false);
            }}
            onNewGame={newGame}
            onPrestige={() => (snapshot.defense.defeated ? leaveDefeat() : setPrestigeOpen((v) => !v))}
          />
          {prestigeOpen && (
            <RelicsPanel
              view={selectRelics(snapshot, SIMULATION)}
              onBuy={(relicId) => dispatch({ type: 'buyRelic', relicId })}
              onClose={() => setPrestigeOpen(false)}
            />
          )}
        </main>
      ) : snapshot.defense.defeated ? (
        <main className="mx-auto max-w-2xl space-y-4 p-6 font-mono">
          <header>
            <h1 className="text-xl font-bold">Hearth</h1>
          </header>
          <DefeatScreen
            summary={selectRunSummary(snapshot, SIMULATION)}
            onRestart={() => newGame(true)}
            onMenu={leaveDefeat}
          />
        </main>
      ) : (
        <main className="mx-auto max-w-2xl space-y-4 px-6 pb-6 font-mono">
          <TopBar
            clock={clock}
            gold={snapshot.resources.gold}
            progress={selectRunProgress(snapshot, SIMULATION)}
            onTogglePause={() => dispatch({ type: 'setPaused', paused: !clock.isPaused })}
            onSkipToNight={() => dispatch({ type: 'skipToNight' })}
            onSkipToDay={() => dispatch({ type: 'skipToDay' })}
            onMenu={openMenu}
          />
          <header className="flex items-baseline justify-between">
            <h1 className="text-xl font-bold">Hearth</h1>
            <p className="text-sm opacity-70">Greybox da Fase 3 · v{__APP_VERSION__}</p>
          </header>
          <TabBar tabs={TABS} active={tab} onSelect={setTab} />
          <ActiveTab snapshot={snapshot} dispatch={dispatch} />
          <footer className="space-y-4 border-t-2 border-neutral-300 pt-4">
            {DEBUG && (
              <DebugPanel
                view={selectDebug(snapshot, SIMULATION)}
                speed={speed}
                onSpeed={changeSpeed}
                onAddGold={(amount) => dispatch({ type: 'debugAddGold', amount })}
                onUnlockRecipes={() => dispatch({ type: 'debugUnlockRecipes' })}
                onJumpToNight={(n) => dispatch({ type: 'debugJumpToNight', night: n })}
                onNewRunWithSeed={(seed) => dispatch({ type: 'newRun', seed })}
                onAddPrestige={(amount) => dispatch({ type: 'debugAddPrestige', amount })}
                onAddHero={(classId, rarity, potential) =>
                  dispatch({ type: 'debugAddHero', classId, rarity, potential })
                }
                onLevelTeam={(levels) => dispatch({ type: 'debugLevelTeam', levels })}
                onReviveTeam={() => dispatch({ type: 'debugReviveTeam' })}
                onSetTavernHp={(fraction) => dispatch({ type: 'debugSetTavernHp', fraction })}
                onAddGear={(gearId, rarity, level) => dispatch({ type: 'debugAddGear', gearId, rarity, level })}
              />
            )}
            <SavePanel command={command} onHardReset={() => dispatch({ type: 'hardReset' })} getReport={getReport} />
          </footer>
        </main>
      )}
      {transition && !menuOpen && (
        <TransitionOverlay view={transition} durationMs={TRANSITION_MS} onDone={endTransition} />
      )}
    </div>
  );
}

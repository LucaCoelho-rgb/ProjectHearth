import { selectClock, selectGenerators, type GameEngine } from '../core';
import { SIMULATION } from '../data/balance';
import { GeneratorsPanel } from './components/GeneratorsPanel';
import { PhasePanel } from './components/PhasePanel';
import { ResourcesPanel } from './components/ResourcesPanel';
import { SavePanel } from './components/SavePanel';
import { useGame } from './useGame';

export function App({ engine }: { engine: GameEngine }) {
  const { snapshot, dispatch, command } = useGame(engine);
  const clock = selectClock(snapshot, SIMULATION.clock);
  const generators = selectGenerators(snapshot, SIMULATION.generators);

  return (
    <main className="mx-auto min-h-screen max-w-xl space-y-4 p-6 font-mono">
      <header>
        <h1 className="text-xl font-bold">Hearth</h1>
        <p className="text-sm opacity-70">Greybox da Fase 1 · v{__APP_VERSION__}</p>
      </header>
      <PhasePanel clock={clock} />
      <ResourcesPanel resources={snapshot.resources} />
      <GeneratorsPanel
        generators={generators}
        onBuy={(generatorId) => dispatch({ type: 'buyGenerator', generatorId })}
      />
      <SavePanel command={command} onHardReset={() => dispatch({ type: 'hardReset' })} />
    </main>
  );
}

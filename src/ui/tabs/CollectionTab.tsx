import { selectCollectionAreas, selectGenerators } from '../../core';
import { simulationFor } from '../simulation';
import { GeneratorsPanel } from '../components/GeneratorsPanel';
import type { TabProps } from './types';

/** Aba Coleta: Caçadores, Coletores e áreas de coleta. */
export function CollectionTab({ snapshot, dispatch }: TabProps) {
  const config = simulationFor(snapshot);
  return (
    <GeneratorsPanel
      generators={selectGenerators(snapshot, config)}
      areas={selectCollectionAreas(snapshot, config)}
      onBuy={(generatorId) => dispatch({ type: 'buyGenerator', generatorId })}
      onSetUnitArea={(generatorId, index, areaId) => dispatch({ type: 'setCollectorArea', generatorId, index, areaId })}
      onSetAllAreas={(areaId) => dispatch({ type: 'setAllCollectorsArea', areaId })}
    />
  );
}

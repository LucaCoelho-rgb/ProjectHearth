import { selectCollectionAreas, selectGenerators } from '../../core';
import { SIMULATION } from '../../data/simulation';
import { GeneratorsPanel } from '../components/GeneratorsPanel';
import type { TabProps } from './types';

/** Aba Coleta: Caçadores, Coletores e áreas de coleta. */
export function CollectionTab({ snapshot, dispatch }: TabProps) {
  return (
    <GeneratorsPanel
      generators={selectGenerators(snapshot, SIMULATION)}
      areas={selectCollectionAreas(snapshot, SIMULATION)}
      onBuy={(generatorId) => dispatch({ type: 'buyGenerator', generatorId })}
      onSetUnitArea={(generatorId, index, areaId) => dispatch({ type: 'setCollectorArea', generatorId, index, areaId })}
      onSetAllAreas={(areaId) => dispatch({ type: 'setAllCollectorsArea', areaId })}
    />
  );
}

import { selectHeroes } from '../../core';
import { SIMULATION } from '../../data/simulation';
import { TeamPanel } from '../components/TeamPanel';
import { VisitorsPanel } from '../components/VisitorsPanel';
import type { TabProps } from './types';

/** Aba Balcão: heróis visitantes e equipe. */
export function CounterTab({ snapshot, dispatch }: TabProps) {
  const heroes = selectHeroes(snapshot, SIMULATION);
  return (
    <>
      <VisitorsPanel heroes={heroes} onRecruit={(heroId) => dispatch({ type: 'recruitHero', heroId })} />
      <TeamPanel
        heroes={heroes}
        onDismiss={(heroId) => dispatch({ type: 'dismissHero', heroId })}
        onRevive={(heroId) => dispatch({ type: 'reviveHero', heroId })}
        onMove={(heroId, direction) => dispatch({ type: 'moveHero', heroId, direction })}
      />
    </>
  );
}

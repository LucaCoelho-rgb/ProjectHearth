import { useState } from 'react';
import { selectHeroSheet, selectHeroes } from '../../core';
import { SIMULATION } from '../../data/simulation';
import { HeroStatsPanel } from '../components/HeroStatsPanel';
import { TeamPanel } from '../components/TeamPanel';
import { VisitorsPanel } from '../components/VisitorsPanel';
import type { TabProps } from './types';

/** Aba Balcão: heróis visitantes, equipe e a ficha de stats de um herói. */
export function CounterTab({ snapshot, dispatch }: TabProps) {
  const [inspecting, setInspecting] = useState<number | null>(null);
  const heroes = selectHeroes(snapshot, SIMULATION);
  const sheet = inspecting === null ? null : selectHeroSheet(snapshot, SIMULATION, inspecting);
  return (
    <>
      <VisitorsPanel
        heroes={heroes}
        onRecruit={(heroId) => dispatch({ type: 'recruitHero', heroId })}
        onInspect={setInspecting}
      />
      <TeamPanel
        heroes={heroes}
        onDismiss={(heroId) => dispatch({ type: 'dismissHero', heroId })}
        onRevive={(heroId) => dispatch({ type: 'reviveHero', heroId })}
        onMove={(heroId, direction) => dispatch({ type: 'moveHero', heroId, direction })}
        onInspect={setInspecting}
      />
      {sheet && <HeroStatsPanel sheet={sheet} onClose={() => setInspecting(null)} />}
    </>
  );
}

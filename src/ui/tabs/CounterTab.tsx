import { useState } from 'react';
import { selectHeroSheet, selectHeroes, selectTalentTree } from '../../core';
import { SIMULATION } from '../../data/simulation';
import { HeroStatsPanel } from '../components/HeroStatsPanel';
import { TalentPanel } from '../components/TalentPanel';
import { TeamPanel } from '../components/TeamPanel';
import { VisitorsPanel } from '../components/VisitorsPanel';
import type { TabProps } from './types';

/** Aba Balcão: heróis visitantes, equipe, ficha de stats e árvore de talentos de um herói. */
export function CounterTab({ snapshot, dispatch }: TabProps) {
  const [inspecting, setInspecting] = useState<number | null>(null);
  const [talentsOf, setTalentsOf] = useState<number | null>(null);
  const heroes = selectHeroes(snapshot, SIMULATION);
  const sheet = inspecting === null ? null : selectHeroSheet(snapshot, SIMULATION, inspecting);
  const tree = talentsOf === null ? null : selectTalentTree(snapshot, SIMULATION, talentsOf);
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
        onTalents={setTalentsOf}
      />
      {sheet && <HeroStatsPanel sheet={sheet} onClose={() => setInspecting(null)} />}
      {tree && (
        <TalentPanel
          tree={tree}
          onLearn={(talentId) => dispatch({ type: 'learnTalent', heroId: tree.heroId, talentId })}
          onRespec={() => dispatch({ type: 'respecTalents', heroId: tree.heroId })}
          onClose={() => setTalentsOf(null)}
        />
      )}
    </>
  );
}

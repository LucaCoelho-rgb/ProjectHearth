import { useState } from 'react';
import { selectHeroEquipment, selectHeroSheet, selectHeroes, selectTalentTree } from '../../core';
import { simulationFor } from '../simulation';
import { EquipmentPanel } from '../components/EquipmentPanel';
import { HeroStatsPanel } from '../components/HeroStatsPanel';
import { TalentPanel } from '../components/TalentPanel';
import { TeamPanel } from '../components/TeamPanel';
import { VisitorsPanel } from '../components/VisitorsPanel';
import type { TabProps } from './types';

/** Aba Balcão: heróis visitantes, equipe, ficha de stats, árvore de talentos e equipamentos de um herói. */
export function CounterTab({ snapshot, dispatch }: TabProps) {
  const config = simulationFor(snapshot);
  const [inspecting, setInspecting] = useState<number | null>(null);
  const [talentsOf, setTalentsOf] = useState<number | null>(null);
  const [gearOf, setGearOf] = useState<number | null>(null);
  const heroes = selectHeroes(snapshot, config);
  const sheet = inspecting === null ? null : selectHeroSheet(snapshot, config, inspecting);
  const tree = talentsOf === null ? null : selectTalentTree(snapshot, config, talentsOf);
  const gear = gearOf === null ? null : selectHeroEquipment(snapshot, config, gearOf);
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
        onEquip={setGearOf}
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
      {gear && (
        <EquipmentPanel
          equipment={gear}
          onEquip={(slotIndex) => dispatch({ type: 'equipItem', heroId: gear.heroId, slotIndex })}
          onUnequip={(slot) => dispatch({ type: 'unequipItem', heroId: gear.heroId, slot })}
          onUpgrade={(slot) => dispatch({ type: 'upgradeGear', target: { heroId: gear.heroId, slot } })}
          onClose={() => setGearOf(null)}
        />
      )}
    </>
  );
}

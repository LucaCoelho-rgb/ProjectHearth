import { useState } from 'react';
import type { DebugView } from '../../core';
import type { GearId } from '../../data/equipment';
import type { HeroClassId, HeroStatId } from '../../data/heroes';
import type { RarityId } from '../../data/rarities';
import { Icon } from '../Icon';

interface Props {
  view: DebugView;
  speed: number;
  onSpeed: (speed: number) => void;
  onAddGold: (amount: number) => void;
  onUnlockRecipes: () => void;
  onJumpToNight: (night: number) => void;
  onNewRunWithSeed: (seed: number) => void;
  onAddPrestige: (amount: number) => void;
  onAddHero: (classId: HeroClassId, rarity: RarityId, potential: Partial<Record<HeroStatId, number>>) => void;
  onLevelTeam: (levels: number) => void;
  onReviveTeam: () => void;
  onSetTavernHp: (fraction: number) => void;
  onAddGear: (gearId: GearId, rarity: RarityId, level: number) => void;
}

const SPEEDS = [1, 2, 4, 10] as const;

/** Painel de debug (aberto com `?debug=1` no endereço): atalhos para testar. Sem regra de jogo. */
export function DebugPanel({
  view,
  speed,
  onSpeed,
  onAddGold,
  onUnlockRecipes,
  onJumpToNight,
  onNewRunWithSeed,
  onAddPrestige,
  onAddHero,
  onLevelTeam,
  onReviveTeam,
  onSetTavernHp,
  onAddGear,
}: Props) {
  const [night, setNight] = useState(view.dayNumber + 1);
  const [heroClass, setHeroClass] = useState<HeroClassId>(view.classes[0]!.id);
  const [heroRarity, setHeroRarity] = useState<RarityId>('comum');
  const [heroPotential, setHeroPotential] = useState({ hp: 50, attack: 50, defense: 50, speed: 50, agility: 50 });
  const [gearId, setGearId] = useState<GearId>(view.gear[0]!.id);
  const [gearRarity, setGearRarity] = useState<RarityId>('comum');
  const [gearLevel, setGearLevel] = useState(String(Math.max(1, view.dayNumber)));
  const parsedLevel = Number(gearLevel);
  const levelOk = Number.isInteger(parsedLevel) && parsedLevel >= 1 && parsedLevel <= 999;
  const select = 'rounded border border-neutral-400 px-1';
  const rarityOptions = view.rarities.map((r) => (
    <option key={r.id} value={r.id}>
      {r.name}
    </option>
  ));
  const [seed, setSeed] = useState(String(view.runSeed));
  const parsedSeed = Number(seed);
  const seedOk = seed.trim() !== '' && Number.isInteger(parsedSeed) && parsedSeed >= 0 && parsedSeed <= 0xffffffff;
  const button =
    'rounded border border-purple-700 bg-white px-2 py-0.5 hover:bg-purple-100 disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <section className="space-y-2 rounded border-2 border-dashed border-purple-700 bg-purple-50 p-4 text-sm" data-debug>
      <h2 className="font-bold text-purple-900">
        <Icon name="basicos/debug" /> Debug (só para testes)
      </h2>
      <p className="text-xs opacity-70">
        Semente da run: <span data-run-seed>{view.runSeed}</span> · {view.phase} {view.dayNumber} · noites vencidas{' '}
        {view.nightsSurvived}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Icon name="basicos/velocidade" /> Velocidade:
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={speed === s}
            className={`${button} ${speed === s ? 'bg-purple-200 font-bold' : ''}`}
            onClick={() => onSpeed(s)}
          >
            {s}x
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} onClick={() => onAddGold(100)}>
          +100 <Icon name="basicos/ouro" className="text-yellow-600" title="Ouro" />
        </button>
        <button type="button" className={button} disabled={view.missingRecipes === 0} onClick={onUnlockRecipes}>
          Liberar todas as receitas
        </button>
        <button type="button" className={button} onClick={() => onAddPrestige(10)}>
          +10 PP <span className="text-xs opacity-60">(saldo {view.prestigePoints})</span>
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2" data-debug-team>
        Equipe ({view.teamSize}/{view.teamLimit}):
        <button type="button" className={button} disabled={view.teamSize === 0} onClick={() => onLevelTeam(5)}>
          +5 níveis
        </button>
        <button
          type="button"
          className={button}
          disabled={view.deadHeroes === 0 || !view.canJump}
          onClick={onReviveTeam}
        >
          Reviver caídos
        </button>
        <span className="flex items-center gap-1">
          Taverna {view.tavernHpPercent}%:
          {[1, 0.5, 0.1].map((f) => (
            <button key={f} type="button" className={button} onClick={() => onSetTavernHp(f)}>
              {f * 100}%
            </button>
          ))}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2" data-debug-hero>
        Herói:
        <select value={heroClass} onChange={(e) => setHeroClass(e.target.value as HeroClassId)} className={select}>
          {view.classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select value={heroRarity} onChange={(e) => setHeroRarity(e.target.value as RarityId)} className={select}>
          {rarityOptions}
        </select>
        Potencial
        {(
          [
            ['hp', 'HP'],
            ['attack', 'ATQ'],
            ['defense', 'DEF'],
            ['speed', 'VEL'],
            ['agility', 'AGI'],
          ] as const
        ).map(([stat, label]) => (
          <label key={stat} className="flex items-center gap-1">
            {label}
            <input
              type="number"
              min={0}
              max={100}
              value={heroPotential[stat]}
              onChange={(e) =>
                setHeroPotential((p) => ({
                  ...p,
                  [stat]: Math.min(100, Math.max(0, Math.round(Number(e.target.value)))),
                }))
              }
              className="w-14 rounded border border-neutral-400 px-1"
            />
            %
          </label>
        ))}
        <button
          type="button"
          className={button}
          disabled={view.teamSize >= view.teamLimit}
          onClick={() =>
            onAddHero(heroClass, heroRarity, {
              hp: heroPotential.hp / 100,
              attack: heroPotential.attack / 100,
              defense: heroPotential.defense / 100,
              speed: heroPotential.speed / 100,
              agility: heroPotential.agility / 100,
            })
          }
        >
          Pôr na equipe
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2" data-debug-gear>
        Equipamento:
        <select value={gearId} onChange={(e) => setGearId(e.target.value as GearId)} className={select}>
          {view.gear.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <select value={gearRarity} onChange={(e) => setGearRarity(e.target.value as RarityId)} className={select}>
          {rarityOptions}
        </select>
        <label className="flex items-center gap-1">
          Nível
          <input
            value={gearLevel}
            onChange={(e) => setGearLevel(e.target.value)}
            inputMode="numeric"
            className="w-14 rounded border border-neutral-400 px-1"
          />
        </label>
        <button
          type="button"
          className={button}
          disabled={!levelOk}
          onClick={() => onAddGear(gearId, gearRarity, parsedLevel)}
        >
          Pôr no estoque
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1">
          Pular para a noite
          <input
            type="number"
            min={view.dayNumber + 1}
            value={night}
            onChange={(e) => setNight(Math.floor(Number(e.target.value)))}
            className="w-16 rounded border border-neutral-400 px-1"
          />
        </label>
        <button
          type="button"
          className={button}
          disabled={!view.canJump || !(night > view.dayNumber)}
          onClick={() => onJumpToNight(night)}
        >
          Ir
        </button>
        <span className="text-xs opacity-60">vai para o Dia antes dela; noites anteriores contam como vencidas</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1">
          Nova partida com a semente
          <input
            value={seed}
            onChange={(e) => setSeed(e.target.value)}
            inputMode="numeric"
            className="w-32 rounded border border-neutral-400 px-1"
          />
        </label>
        <button type="button" className={button} disabled={!seedOk} onClick={() => onNewRunWithSeed(parsedSeed)}>
          Começar
        </button>
      </div>
    </section>
  );
}

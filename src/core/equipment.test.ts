import { describe, expect, it } from 'vitest';
import { GEAR_IDS } from '../data/equipment';
import { SIMULATION } from '../data/simulation';
import { applyAction } from './actions';
import {
  enemyGearChance,
  gearBonus,
  gearDropChance,
  gearLevel,
  isGear,
  rollEnemyGear,
  rollGearDrop,
} from './equipment';
import { heroStats, makeHero } from './heroes';
import { addGear, addItem, countUsedSlots, createInventory } from './inventory';
import { step } from './loop';
import { deserialize, migrate, serialize } from './save';
import { selectHeroEquipment, selectHeroes, selectInventory } from './selectors';
import { createInitialState, type GameState } from './state';
import { fixedRng } from './test-utils';

describe('equipamentos: dados e bônus', () => {
  it('os 3 equipamentos são itens "gear" com os 3 slots', () => {
    expect(GEAR_IDS.every((id) => SIMULATION.items[id].kind === 'gear' && isGear(id))).toBe(true);
    expect(new Set(GEAR_IDS.map((id) => SIMULATION.gear[id].slot))).toEqual(new Set(['arma', 'armadura', 'acessorio']));
    expect(isGear('carne')).toBe(false);
  });

  it('bônus = base × raridade × (1 + 10% por nível acima do 1)', () => {
    expect(gearBonus('espada', 'comum', 1, SIMULATION)).toEqual({ attack: 2 });
    expect(gearBonus('espada', 'epico', 1, SIMULATION)).toEqual({ attack: 6 });
    expect(gearBonus('espada', 'comum', 11, SIMULATION)).toEqual({ attack: 4 });
    expect(gearBonus('armadura', 'incomum', 3, SIMULATION)).toEqual({ constitution: 18 });
    expect(gearBonus('amuleto', 'comum', 1, SIMULATION)).toEqual({ agility: 10, constitution: 5 });
  });

  it('chance de drop = 2% × custo; chefe sempre', () => {
    expect(gearDropChance(SIMULATION.enemies.esqueleto, SIMULATION.gearRules)).toBeCloseTo(0.02);
    expect(gearDropChance(SIMULATION.enemies.necromante, SIMULATION.gearRules)).toBeCloseTo(0.06);
    expect(gearDropChance(SIMULATION.enemies.lich, SIMULATION.gearRules)).toBe(1);
  });

  it('o drop tem a raridade do inimigo e o nível da curva da noite', () => {
    expect(rollGearDrop(SIMULATION.enemies.esqueleto, 'comum', 4, fixedRng(0.5), SIMULATION)).toBeNull();
    expect(rollGearDrop(SIMULATION.enemies.esqueleto, 'raro', 50, fixedRng(0.01, 0), SIMULATION)).toMatchObject({
      itemId: 'espada',
      rarity: 'raro',
      level: 16,
      props: [
        { stat: 'attack', flat: 0.25 },
        { stat: 'critChance', flat: 0.0025 },
      ],
    });
  });

  it('nível do item = max(1, ⌊x²/(100 + x)⌋)', () => {
    const R = SIMULATION.gearRules;
    expect([1, 10, 11, 20, 30, 50, 70, 100, 150, 200].map((n) => gearLevel(n, R))).toEqual([
      1, 1, 1, 3, 6, 16, 28, 50, 90, 133,
    ]);
  });

  it('inimigos: chance por slot 0 até a noite 8, +2%/noite, teto de 60%', () => {
    const R = SIMULATION.gearRules;
    expect(enemyGearChance(20, R)).toBe(0);
    expect(enemyGearChance(21, R)).toBeCloseTo(0.01);
    expect(enemyGearChance(35, R)).toBeCloseTo(0.15);
    expect(enemyGearChance(60, R)).toBeCloseTo(0.4);
    expect(enemyGearChance(90, R)).toBeCloseTo(0.4);
    // Antes da noite 9 não gasta sorteio.
    expect(rollEnemyGear(5, 'comum', () => 0, SIMULATION)).toEqual([]);
    // Cada slot sorteia separado: 0,1 < 60% veste, 0,9 não.
    expect(rollEnemyGear(50, 'raro', fixedRng(0.1, 0.9, 0.1), SIMULATION)).toEqual([
      { itemId: 'espada', rarity: 'raro', level: 16 },
      { itemId: 'amuleto', rarity: 'raro', level: 16 },
    ]);
  });
});

describe('equipamentos no estoque', () => {
  const config = { slotCount: 3, maxStack: 10 };

  it('equipamento ocupa um slot sozinho e não empilha', () => {
    let inv = createInventory(config);
    inv = addGear(inv, 'espada', 'comum', 2).inventory;
    inv = addGear(inv, 'espada', 'comum', 2).inventory;
    expect(countUsedSlots(inv)).toBe(2);
    expect(inv[0]).toEqual({ itemId: 'espada', rarity: 'comum', quantity: 1, level: 2 });
    // Itens comuns não se misturam com o slot do equipamento.
    inv = addItem(inv, 'carne', 'comum', 3, config).inventory;
    expect(inv[2]).toEqual({ itemId: 'carne', rarity: 'comum', quantity: 3 });
    const full = addGear(inv, 'amuleto', 'raro', 1);
    expect(full).toMatchObject({ added: 0, lost: 1 });
  });

  it('aparece no estoque com slot, nível e bônus, e pode ser descartado', () => {
    const s = createInitialState();
    s.inventory = addGear(s.inventory, 'armadura', 'incomum', 3).inventory;
    const slot = selectInventory(s, SIMULATION).slots[0]!;
    expect(slot.gear).toEqual({
      slotName: 'Armadura',
      level: 3,
      bonuses: [{ stat: 'constitution', name: 'Constituição', value: 18 }],
      upgradeCost: 34,
      canUpgrade: false,
    });
    const r = applyAction(s, { type: 'discardSlot', slotIndex: 0 }, SIMULATION);
    expect(r.ok && r.state.inventory[0]).toBeNull();
  });

  it('sobrevive a salvar e carregar; save com equipamento sem nível é recusado', () => {
    const s = createInitialState();
    s.inventory = addGear(s.inventory, 'amuleto', 'epico', 7).inventory;
    const r = deserialize(serialize(s, 1));
    expect(r.ok && r.save.state.inventory[0]).toEqual({ itemId: 'amuleto', rarity: 'epico', quantity: 1, level: 7 });
    const bad = createInitialState();
    bad.inventory[0] = { itemId: 'amuleto', rarity: 'epico', quantity: 2 };
    expect(deserialize(serialize(bad, 1)).ok).toBe(false);
  });
});

describe('drop no combate', () => {
  it('o Lich sempre deixa um equipamento do nível da noite; combate não dá mais ingrediente', () => {
    let s: GameState = { ...createInitialState(7), isPaused: false };
    s.heroes.guaranteedDone = true;
    s.heroes.team = [makeHero(1, 'barbaro', 'epico', fixedRng(0.1), SIMULATION)];
    s.heroes.team[0] = { ...s.heroes.team[0]!, level: 30 };
    s.defense.nextWave = [{ enemyId: 'lich', rarity: 'comum' }];
    s.inventory = addItem(s.inventory, 'carne_cozida_fina', 'incomum', 2, SIMULATION.inventory).inventory;
    s = applyAction(s, { type: 'skipToNight' }, SIMULATION).state;
    for (let t = 0; t < 45 && s.clock.phase === 'night'; t += 0.1) s = step(s, 0.1, SIMULATION);
    expect(s.defense.lastReport).toMatchObject({ won: true, drops: 1 });
    const gear = s.inventory.filter((x) => x && SIMULATION.items[x.itemId].kind === 'gear');
    expect(gear).toHaveLength(1);
    expect(gear[0]).toMatchObject({ rarity: 'comum', level: 1, quantity: 1 });
    expect(s.inventory.some((x) => x && SIMULATION.items[x.itemId].kind === 'ingredient')).toBe(false);
  });
});

describe('Despensa (+4 slots no estoque)', () => {
  it('cada nível aumenta o estoque em 4 slots vazios, sem teto', () => {
    let s: GameState = { ...createInitialState(), resources: { gold: 10_000 } };
    const base = s.inventory.length;
    s.inventory = addItem(s.inventory, 'carne', 'comum', 3, SIMULATION.inventory).inventory;
    for (let level = 1; level <= 5; level++) {
      const r = applyAction(s, { type: 'buyUpgrade', upgradeId: 'despensa' }, SIMULATION);
      if (!r.ok) throw new Error(r.error);
      s = r.state;
      expect(s.inventory).toHaveLength(base + 4 * level);
      expect(selectInventory(s, SIMULATION).capacity).toBe(base + 4 * level);
    }
    expect(s.inventory[0]).toEqual({ itemId: 'carne', rarity: 'comum', quantity: 3 });
    // O estoque maior sobrevive a salvar e carregar.
    const loaded = deserialize(serialize(s, 1));
    expect(loaded.ok && loaded.save.state.inventory).toHaveLength(s.inventory.length);
  });

  it('save com estoque de tamanho diferente do que a Despensa dá é ajustado ao carregar', () => {
    const s = createInitialState();
    s.inventory = [...s.inventory, null, null, null, null];
    const loaded = deserialize(serialize(s, 1));
    expect(loaded.ok && loaded.save.state.inventory).toHaveLength(20);
  });

  it('migra do schema 20: Despensa no nível 0', () => {
    const { despensa: _d, ...upgrades } = createInitialState().upgrades;
    const state = { ...createInitialState(), schemaVersion: 20, upgrades };
    const r = migrate({ schemaVersion: 20, savedAt: 1, state });
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.upgrades.despensa).toBe(0);
  });
});

describe('equipar heróis', () => {
  function withHeroAndGear(): GameState {
    const s = createInitialState(1);
    s.heroes.team = [makeHero(1, 'barbaro', 'comum', fixedRng(0.1), SIMULATION)];
    s.inventory = addGear(s.inventory, 'espada', 'raro', 3).inventory;
    s.inventory = addGear(s.inventory, 'espada', 'comum', 1).inventory;
    return s;
  }

  it('equipar tira o item do estoque e soma o bônus nos stats', () => {
    const s = withHeroAndGear();
    const before = heroStats(s.heroes.team[0]!, SIMULATION).attack;
    const r = applyAction(s, { type: 'equipItem', heroId: 1, slotIndex: 0 }, SIMULATION);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.heroes.team[0]!.equipment.arma).toEqual({ itemId: 'espada', rarity: 'raro', level: 3 });
    expect(r.state.inventory[0]).toBeNull();
    // Espada rara nv 3: 2 × 2 × 1,2 = 4,8 de ATQ fixo (stats finais arredondados).
    expect(heroStats(r.state.heroes.team[0]!, SIMULATION).attack).toBeCloseTo(before + 4.8, 0);
  });

  it('trocar devolve o item antigo para o mesmo slot do estoque', () => {
    const first = applyAction(withHeroAndGear(), { type: 'equipItem', heroId: 1, slotIndex: 0 }, SIMULATION);
    if (!first.ok) throw new Error(first.error);
    const r = applyAction(first.state, { type: 'equipItem', heroId: 1, slotIndex: 1 }, SIMULATION);
    if (!r.ok) throw new Error(r.error);
    expect(r.state.heroes.team[0]!.equipment.arma).toEqual({ itemId: 'espada', rarity: 'comum', level: 1 });
    expect(r.state.inventory[1]).toEqual({ itemId: 'espada', rarity: 'raro', quantity: 1, level: 3 });
  });

  it('não equipa de Noite, nem ingrediente, nem slot vazio', () => {
    const s = withHeroAndGear();
    expect(
      applyAction(
        { ...s, clock: { ...s.clock, phase: 'night' } },
        { type: 'equipItem', heroId: 1, slotIndex: 0 },
        SIMULATION,
      ).ok,
    ).toBe(false);
    s.inventory = addItem(s.inventory, 'carne', 'comum', 1, SIMULATION.inventory).inventory;
    const r = applyAction(s, { type: 'equipItem', heroId: 1, slotIndex: 2 }, SIMULATION);
    expect(r.ok ? null : r.error).toBe('not-gear');
    const empty = applyAction(s, { type: 'equipItem', heroId: 1, slotIndex: 10 }, SIMULATION);
    expect(empty.ok ? null : empty.error).toBe('empty-slot');
  });

  it('tirar precisa de espaço no estoque', () => {
    const r = applyAction(withHeroAndGear(), { type: 'equipItem', heroId: 1, slotIndex: 0 }, SIMULATION);
    if (!r.ok) throw new Error(r.error);
    const full = {
      ...r.state,
      inventory: r.state.inventory.map(
        (slot) => slot ?? { itemId: 'carne' as const, rarity: 'comum' as const, quantity: 1 },
      ),
    };
    const blocked = applyAction(full, { type: 'unequipItem', heroId: 1, slot: 'arma' }, SIMULATION);
    expect(blocked.ok ? null : blocked.error).toBe('inventory-full');
    const ok = applyAction(r.state, { type: 'unequipItem', heroId: 1, slot: 'arma' }, SIMULATION);
    if (!ok.ok) throw new Error(ok.error);
    expect(ok.state.heroes.team[0]!.equipment.arma).toBeNull();
    expect(countUsedSlots(ok.state.inventory)).toBe(2);
  });

  it('dispensar o herói devolve os itens; sem espaço no estoque, a dispensa é recusada', () => {
    const r = applyAction(withHeroAndGear(), { type: 'equipItem', heroId: 1, slotIndex: 0 }, SIMULATION);
    if (!r.ok) throw new Error(r.error);
    const back = applyAction(r.state, { type: 'dismissHero', heroId: 1 }, SIMULATION);
    if (!back.ok) throw new Error(back.error);
    expect(back.state.inventory[0]).toEqual({ itemId: 'espada', rarity: 'raro', quantity: 1, level: 3 });
    const full = {
      ...r.state,
      inventory: r.state.inventory.map(
        (slot) => slot ?? { itemId: 'carne' as const, rarity: 'comum' as const, quantity: 1 },
      ),
    };
    const refused = applyAction(full, { type: 'dismissHero', heroId: 1 }, SIMULATION);
    expect(refused).toEqual({ ok: false, error: 'inventory-full', state: full });
    expect(selectHeroes(full, SIMULATION).team[0]!.dismissBlocker).toBe('space');
    expect(selectHeroes(r.state, SIMULATION).team[0]!.dismissBlocker).toBeNull();
  });

  it('dispensar só de Dia, como tirar os itens', () => {
    const s = withHeroAndGear();
    const night: GameState = { ...s, clock: { ...s.clock, phase: 'night' } };
    const refused = applyAction(night, { type: 'dismissHero', heroId: 1 }, SIMULATION);
    expect(refused).toEqual({ ok: false, error: 'not-day', state: night });
    expect(selectHeroes(night, SIMULATION).team[0]!.dismissBlocker).toBe('night');
  });

  it('o painel mostra os slots e os itens do estoque que servem em cada um', () => {
    const view = selectHeroEquipment(withHeroAndGear(), SIMULATION, 1)!;
    expect(view.slots.map((sl) => sl.slot)).toEqual(['arma', 'armadura', 'acessorio']);
    expect(view.slots[0]!.candidates.map((c) => c.slotIndex)).toEqual([0, 1]);
    expect(view.slots[1]!.candidates).toEqual([]);
    expect(view.canChange).toBe(true);
  });

  it('migra do schema 21: heróis sem equipamento', () => {
    const s = withHeroAndGear();
    const team = s.heroes.team.map(({ equipment: _e, ...h }) => h);
    const state = { ...s, schemaVersion: 21, heroes: { ...s.heroes, team } };
    const r = migrate({ schemaVersion: 21, savedAt: 1, state });
    if (!r.ok) throw new Error(r.error);
    expect(r.save.state.heroes.team[0]!.equipment).toEqual({ arma: null, armadura: null, acessorio: null });
  });
});

describe('propriedades do item (B4)', () => {
  it('somam ao bônus do tipo e seguem o item ao equipar, trocar, tirar e salvar', () => {
    const props = [{ stat: 'speed' as const, flat: 0.2 }];
    expect(gearBonus('espada', 'comum', 1, SIMULATION, props)).toEqual({
      ...gearBonus('espada', 'comum', 1, SIMULATION),
      speed: 0.2,
    });
    const s = createInitialState(1);
    s.heroes.team = [makeHero(1, 'barbaro', 'comum', fixedRng(0.1), SIMULATION)];
    s.inventory = addGear(s.inventory, 'espada', 'raro', 3, { props }).inventory;
    s.inventory = addGear(s.inventory, 'espada', 'comum', 1).inventory;
    const on = applyAction(s, { type: 'equipItem', heroId: 1, slotIndex: 0 }, SIMULATION);
    if (!on.ok) throw new Error(on.error);
    expect(on.state.heroes.team[0]!.equipment.arma).toEqual({ itemId: 'espada', rarity: 'raro', level: 3, props });
    const swap = applyAction(on.state, { type: 'equipItem', heroId: 1, slotIndex: 1 }, SIMULATION);
    if (!swap.ok) throw new Error(swap.error);
    expect(swap.state.inventory[1]).toEqual({ itemId: 'espada', rarity: 'raro', quantity: 1, level: 3, props });
    const loaded = deserialize(serialize(on.state, 1));
    if (!loaded.ok) throw new Error(loaded.error);
    expect(loaded.save.state.heroes.team[0]!.equipment.arma!.props).toEqual(props);
    const off = applyAction(on.state, { type: 'unequipItem', heroId: 1, slot: 'arma' }, SIMULATION);
    if (!off.ok) throw new Error(off.error);
    expect(off.state.inventory[0]).toEqual({ itemId: 'espada', rarity: 'raro', quantity: 1, level: 3, props });
  });

  it('item que não é equipamento não aceita propriedades no save', () => {
    const s = createInitialState(1);
    s.inventory[0] = { itemId: 'carne', rarity: 'comum', quantity: 1, props: [{ stat: 'hp', flat: 1 }] };
    expect(deserialize(serialize(s, 1)).ok).toBe(false);
  });
});

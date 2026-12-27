import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import { applyAction } from './actions';
import { startCombat } from './combat';
import { gearBonus, gearUpgradeCost, rollGearExtras } from './equipment';
import { makeHero } from './heroes';
import { addGear } from './inventory';
import { selectHeroSheet, selectInventory } from './selectors';
import { createInitialState, type GameState } from './state';
import { fixedRng } from './test-utils';

function withHero(gold = 1000): GameState {
  const s = { ...createInitialState(1), resources: { gold } };
  s.heroes.team = [makeHero(1, 'barbaro', 'comum', fixedRng(0.1), SIMULATION)];
  return s;
}

describe('propriedades sorteadas (B7)', () => {
  it('quantidade pela raridade, do pool do slot, sem repetir; Comum não tem', () => {
    expect(rollGearExtras('espada', 'comum', fixedRng(0), SIMULATION)).toEqual({});
    const epic = rollGearExtras('armadura', 'epico', fixedRng(0), SIMULATION);
    // Armadura só tem DEF e HP: 3 propriedades viram 2, sem repetir.
    expect(epic.props!.map((p) => p.stat).sort()).toEqual(['defense', 'hp']);
    const acc = rollGearExtras('amuleto', 'raro', fixedRng(0.99), SIMULATION);
    expect(new Set(acc.props!.map((p) => p.stat)).size).toBe(2);
  });

  it('épico ganha um encantamento do slot quando a lista existir (hoje vazia)', () => {
    expect(rollGearExtras('espada', 'epico', fixedRng(0), SIMULATION).enchant).toBeUndefined();
    const tables = {
      ...SIMULATION,
      gearProperties: { ...SIMULATION.gearProperties, enchantments: { arma: ['fogo'], armadura: [], acessorio: [] } },
    };
    expect(rollGearExtras('espada', 'epico', fixedRng(0), tables).enchant).toBe('fogo');
    expect(rollGearExtras('espada', 'raro', fixedRng(0), tables).enchant).toBeUndefined();
  });

  it('escalam com raridade e +10% por nível, como o bônus do tipo', () => {
    const props = [{ stat: 'hp' as const, flat: 8 }];
    // Raro (×2) nível 3 (×1,2): 8 × 2,4 = 19,2.
    expect(gearBonus('espada', 'raro', 3, SIMULATION, props).hp).toBeCloseTo(19.2);
    // Crítico pequeno não some no arredondamento: Incomum nível 1 = 0,25% × 1,5.
    const crit = [{ stat: 'critChance' as const, flat: SIMULATION.gearProperties.values.critChance! }];
    expect(gearBonus('espada', 'incomum', 1, SIMULATION, crit).critChance).toBe(0.0038);
  });

  it('crítico das propriedades soma na luta e na ficha', () => {
    const s = withHero();
    const plain = startCombat({ ...s, clock: { ...s.clock, phase: 'night' } }, SIMULATION).defense.combat!.heroes[0]!;
    s.heroes.team[0]!.equipment.arma = {
      itemId: 'espada',
      rarity: 'comum',
      level: 1,
      props: [
        { stat: 'critChance', flat: 0.01 },
        { stat: 'critDamage', flat: 0.03 },
      ],
    };
    const fight = startCombat({ ...s, clock: { ...s.clock, phase: 'night' } }, SIMULATION).defense.combat!.heroes[0]!;
    expect(fight.critChance - plain.critChance).toBeCloseTo(0.01);
    expect(fight.critDamage - plain.critDamage).toBeCloseTo(0.03);
    expect(selectHeroSheet(s, SIMULATION, 1)!.crit.chance).toBeCloseTo(fight.critChance);
  });
});

describe('melhorar item (B7)', () => {
  it('custo = 10 × raridade × 1,5^(nível − 1)', () => {
    const R = SIMULATION.gearRules;
    expect([gearUpgradeCost('comum', 1, R), gearUpgradeCost('incomum', 2, R), gearUpgradeCost('epico', 3, R)]).toEqual([
      10, 23, 68,
    ]);
  });

  it('sobe o item do estoque ou vestido, paga ouro, só de Dia', () => {
    const s = withHero(100);
    s.inventory = addGear(s.inventory, 'espada', 'incomum', 2, { props: [{ stat: 'attack', flat: 1 }] }).inventory;
    s.heroes.team[0]!.equipment.armadura = { itemId: 'armadura', rarity: 'comum', level: 1 };
    const inv = applyAction(s, { type: 'upgradeGear', target: { slotIndex: 0 } }, SIMULATION);
    if (!inv.ok) throw new Error(inv.error);
    expect(inv.state.inventory[0]).toMatchObject({ level: 3, props: [{ stat: 'attack', flat: 1 }] });
    expect(inv.state.resources.gold).toBe(77);
    expect(selectInventory(inv.state, SIMULATION).slots[0]!.gear!.level).toBe(3);
    const worn = applyAction(inv.state, { type: 'upgradeGear', target: { heroId: 1, slot: 'armadura' } }, SIMULATION);
    if (!worn.ok) throw new Error(worn.error);
    expect(worn.state.heroes.team[0]!.equipment.armadura!.level).toBe(2);
    expect(worn.state.resources.gold).toBe(67);
    const fail = (state: GameState, target: { slotIndex: number } | { heroId: number; slot: 'arma' }) => {
      const r = applyAction(state, { type: 'upgradeGear', target }, SIMULATION);
      return r.ok ? 'ok' : r.error;
    };
    expect(fail({ ...s, clock: { ...s.clock, phase: 'night' } }, { slotIndex: 0 })).toBe('not-day');
    expect(fail({ ...s, resources: { gold: 5 } }, { slotIndex: 0 })).toBe('insufficient-resources');
    expect(fail(s, { slotIndex: 1 })).toBe('empty-slot');
    expect(fail(s, { heroId: 1, slot: 'arma' })).toBe('empty-slot');
    expect(fail(s, { heroId: 9, slot: 'arma' })).toBe('unknown-hero');
  });
});

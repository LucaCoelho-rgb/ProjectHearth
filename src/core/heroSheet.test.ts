import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import { heroStats, makeHero, tickEffects } from './heroes';
import { onPhaseStart } from './phases';
import { relicConfig } from './relics';
import { selectHeroSheet, type HeroSheetView } from './selectors';
import { createInitialState } from './state';
import { fixedRng } from './test-utils';

function sheetFor(over: Partial<ReturnType<typeof makeHero>>): HeroSheetView {
  const s = createInitialState(1);
  s.heroes.team = [{ ...makeHero(1, 'paladino', 'raro', fixedRng(0.1), SIMULATION), ...over }];
  return selectHeroSheet(s, SIMULATION, 1)!;
}
const row = (sheet: HeroSheetView, stat: string) => sheet.rows.find((r) => r.stat === stat)!;
const amounts = (sheet: HeroSheetView, stat: string) =>
  Object.fromEntries(row(sheet, stat).lines.map((l) => [l.source, l.amount]));

describe('ficha de stats do herói', () => {
  it('mostra cada fonte na ordem do cálculo, somando até o valor final', () => {
    // Paladino raro (+30%), Potencial de Constituição +20%, nível 3 (+16%), com fome.
    const sheet = sheetFor({ potential: { constitution: 0.2, strength: -0.1 }, level: 3, hungry: true });
    const con = amounts(sheet, 'constitution');
    // 100 → ×1,2 = 120 → ×1,3 = 156 → ×1,16 = 180,96 → 181.
    expect(con.base).toBe(100);
    expect(con.potencial).toBeCloseTo(20);
    expect(con.raridade).toBeCloseTo(36);
    expect(con.nivel).toBeCloseTo(24.96);
    expect(row(sheet, 'constitution').final).toBe(181);
    // HP: 130 × 181 ÷ 100 = 235,3. Potencial, raridade e nível só chegam pelos atributos.
    const hp = amounts(sheet, 'hp');
    expect(hp.base).toBe(130);
    expect(hp.potencial).toBeNull();
    expect(hp.raridade).toBeNull();
    expect(hp.nivel).toBe(0);
    expect(hp.atributos).toBeCloseTo(105.3);
    expect(hp.efeitos).toBe(0);
    expect(row(sheet, 'hp').final).toBe(235);

    // Em todo stat, as fontes somam o valor final (antes de arredondar).
    for (const r of sheet.rows) {
      const total = r.lines.reduce((n, l) => n + (l.amount ?? 0), 0);
      expect(Math.abs(total - r.final)).toBeLessThanOrEqual(0.5 + 1e-9);
    }
    const hero = { ...makeHero(1, 'paladino', 'raro', fixedRng(0.1), SIMULATION), level: 3, hungry: true };
    expect(row(sheet, 'speed').final).toBe(heroStats(hero, SIMULATION).speed);
  });

  it('a fome aparece em efeitos, como −50% do ataque final', () => {
    const sheet = sheetFor({ hungry: true });
    const atk = row(sheet, 'attack');
    const efeitos = atk.lines.find((l) => l.source === 'efeitos')!;
    expect(efeitos.percent).toBeCloseTo(-0.5);
    // Força 60 × 1,3 = 78 → ATQ 13,33 × 0,78 = 10,4 → metade = 5,2; a fome tira 5,2.
    expect(efeitos.amount).toBeCloseTo(-5.2);
    expect(atk.final).toBe(5);
  });

  it('velocidade: Potencial vale, raridade e nível não', () => {
    const speed = row(sheetFor({ level: 5, potential: { speed: 0.1 } }), 'speed');
    expect(speed.decimals).toBe(2);
    const by = Object.fromEntries(speed.lines.map((l) => [l.source, l]));
    expect(by.potencial!.amount).toBeCloseTo(0.09);
    expect(by.raridade!.amount).toBeNull();
    expect(by.nivel!.amount).toBe(0);
  });

  it('itens equipados entram como fixos', () => {
    const equipped = sheetFor({
      equipment: { arma: null, armadura: null, acessorio: { itemId: 'amuleto', rarity: 'comum', level: 1 } },
    });
    // Paladino raro: raridade multiplica a base, o item soma depois: Constituição 100 × 1,3 + 5 = 135.
    expect(amounts(equipped, 'constitution').itens).toBe(5);
    expect(amounts(equipped, 'agility').itens).toBe(10);
    expect(row(equipped, 'hp').final).toBe(176); // 130 × 1,35 = 175,5
  });

  it('Estandarte Antigo aparece na linha Relíquias', () => {
    const s = createInitialState(1);
    s.meta = { ...s.meta, relics: { estandarte_antigo: 2 } };
    s.heroes.team = [{ ...makeHero(1, 'paladino', 'comum', fixedRng(0.1), SIMULATION), potential: {} }];
    const sheet = selectHeroSheet(s, relicConfig(SIMULATION, s.meta.relics), 1)!;
    const con = row(sheet, 'constitution').lines.find((l) => l.source === 'reliquias')!;
    expect(con.percent).toBeCloseTo(0.16);
    expect(con.amount).toBeCloseTo(16);
    expect(row(sheet, 'hp').final).toBe(151); // 130 × 1,16
  });

  it('acha visitantes e devolve null para quem não está na taverna', () => {
    const s = createInitialState(1);
    s.heroes.visitors = [
      {
        hero: makeHero(9, 'sacerdote', 'comum', fixedRng(0.1), SIMULATION),
        status: 'waiting',
        timeLeft: 10,
        ticket: 0,
        price: 0,
        dishId: null,
        overnight: false,
      },
    ];
    expect(selectHeroSheet(s, SIMULATION, 9)?.name).toBeTruthy();
    expect(selectHeroSheet(s, SIMULATION, 3)).toBeNull();
  });
});

describe('efeitos com prazo (B1)', () => {
  it('somam nos stats, aparecem em "Fome e efeitos" e caem no amanhecer em que o prazo acaba', () => {
    const base = makeHero(1, 'paladino', 'comum', fixedRng(0.1), SIMULATION);
    const hero = { ...base, effects: [{ source: 'evento:teste', stat: 'attack' as const, percent: 0.5, nights: 2 }] };
    expect(heroStats(hero, SIMULATION).attack).toBeGreaterThan(heroStats(base, SIMULATION).attack);
    const s = createInitialState(1);
    s.heroes.team = [hero];
    const line = row(selectHeroSheet(s, SIMULATION, 1)!, 'attack').lines.find((l) => l.source === 'efeitos')!;
    expect(line.percent).toBeCloseTo(0.5);
    const once = tickEffects(hero);
    expect(once.effects).toEqual([{ ...hero.effects[0], nights: 1 }]);
    expect('effects' in tickEffects(once)).toBe(false);
  });
  it('a virada para o Dia tira uma noite de cada efeito', () => {
    const hero = {
      ...makeHero(1, 'paladino', 'comum', fixedRng(0.1), SIMULATION),
      effects: [{ source: 'evento:teste', stat: 'hp' as const, flat: 5, nights: 1 }],
    };
    const s = createInitialState(1);
    s.heroes.team = [hero];
    const night = onPhaseStart(s, 'night', SIMULATION, fixedRng(0.5));
    expect(night.heroes.team[0]!.effects).toEqual(hero.effects);
    const day = onPhaseStart(night, 'day', SIMULATION, fixedRng(0.5));
    expect('effects' in day.heroes.team[0]!).toBe(false);
  });
});

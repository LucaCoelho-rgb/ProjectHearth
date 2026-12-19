import { describe, expect, it } from 'vitest';
import { SIMULATION } from '../data/simulation';
import { heroStats, makeHero } from './heroes';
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
    // Paladino raro (+30%), Potencial de HP +20%, nível 3 (+16%), com fome.
    const sheet = sheetFor({ potential: { hp: 0.2, attack: -0.1, defense: 0 }, level: 3, hungry: true });
    const hp = amounts(sheet, 'hp');
    // 130 → ×1,2 = 156 → ×1,3 = 202,8 → ×1,16 = 235,248.
    expect(hp.base).toBe(130);
    expect(hp.potencial).toBeCloseTo(26);
    expect(hp.raridade).toBeCloseTo(46.8);
    expect(hp.nivel).toBeCloseTo(32.448);
    expect(hp.itens).toBe(0);
    expect(hp.reliquias).toBe(0);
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
    // 8 × 1,3 = 10,4 → metade = 5,2; a fome tira 5,2.
    expect(efeitos.amount).toBeCloseTo(-5.2);
    expect(atk.final).toBe(5);
  });

  it('velocidade: Potencial e raridade não se aplicam', () => {
    const speed = row(sheetFor({ level: 5 }), 'speed');
    expect(speed.decimals).toBe(2);
    const by = Object.fromEntries(speed.lines.map((l) => [l.source, l]));
    expect(by.potencial!.amount).toBeNull();
    expect(by.raridade!.amount).toBeNull();
    expect(by.nivel!.amount).toBe(0);
  });

  it('todas as fontes existem; itens equipados entram como fixos', () => {
    const lines = row(sheetFor({}), 'hp').lines;
    expect(lines.filter((l) => !l.available)).toEqual([]);
    const equipped = sheetFor({
      potential: { hp: 0, attack: 0, defense: 0 },
      equipment: { arma: null, armadura: null, acessorio: { itemId: 'amuleto', rarity: 'comum', level: 1 } },
    });
    // Paladino raro: raridade multiplica a base, o item soma depois: 130 × 1,3 + 15 = 184.
    expect(amounts(equipped, 'hp').itens).toBe(15);
    expect(row(equipped, 'hp').final).toBe(184);
  });

  it('Estandarte Antigo aparece na linha Relíquias', () => {
    const s = createInitialState(1);
    s.meta = { ...s.meta, relics: { estandarte_antigo: 2 } };
    s.heroes.team = [{ ...makeHero(1, 'paladino', 'comum', fixedRng(0.1), SIMULATION), potential: {} }];
    const sheet = selectHeroSheet(s, relicConfig(SIMULATION, s.meta.relics), 1)!;
    const hp = row(sheet, 'hp').lines.find((l) => l.source === 'reliquias')!;
    expect(hp.percent).toBeCloseTo(0.1);
    expect(hp.amount).toBeCloseTo(13);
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

import { describe, expect, it } from 'vitest';
import { AREA_IDS } from '../data/areas';
import { ENEMIES, ENEMY_IDS } from '../data/enemies';
import { HERO_CLASSES, HERO_CLASS_IDS } from '../data/heroes';
import { ITEMS, type ItemId } from '../data/items';
import { RECIPES } from '../data/recipes';
import { RELIC_IDS } from '../data/relics';
import { TALENT_IDS } from '../data/talents';
import { UPGRADE_IDS } from '../data/upgrades';
import { GENERATOR_IDS } from '../core/state';
import { ICON_SVGS } from './iconSources';
import { icon } from './icons';

/** Código dos componentes da UI, como texto (para achar nomes escritos direto, ex.: name="basicos/ouro"). */
const UI_SOURCES = import.meta.glob(['./**/*.tsx'], { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;

function literalIconNames(): string[] {
  const pattern = /['"]((?:basicos|status|funcoes|habilidades|geradores|upgrades|classes|tags)\/[a-z_]+)['"]/g;
  return Object.values(UI_SOURCES).flatMap((text) => [...text.matchAll(pattern)].map((m) => m[1]!));
}

/** Lista lida pela página de prévia (public/icons/preview.html). */
const MANIFEST = Object.values(
  import.meta.glob('../../public/icons/icons.json', { query: '?raw', import: 'default', eager: true }),
)[0] as string;

describe('ícones embutidos', () => {
  it('icons.json lista todos os SVGs, para a página de prévia', () => {
    const listed = Object.entries(JSON.parse(MANIFEST) as Record<string, string[]>).flatMap(([category, ids]) =>
      ids.map((id) => `${category}/${id}`),
    );
    expect(listed.sort()).toEqual([...ICON_SVGS.keys()].sort());
  });

  it('carrega todos os SVGs de public/icons, com tamanho relativo e currentColor', () => {
    expect(ICON_SVGS.size).toBeGreaterThan(100);
    const bad = [...ICON_SVGS].filter(
      ([, svg]) => !svg.startsWith('<svg') || !svg.includes('width="100%"') || !svg.includes('currentColor'),
    );
    expect(bad.map(([name]) => name)).toEqual([]);
  });

  it('todo ícone que a UI pede pelos dados existe', () => {
    const wanted = [
      ...(Object.keys(ITEMS) as ItemId[]).map((id) => icon.item(id)),
      ...Object.keys(RECIPES).map((id) => icon.recipe(id)),
      ...AREA_IDS.map((id) => icon.area(id)),
      ...GENERATOR_IDS.map((id) => icon.generator(id)),
      ...UPGRADE_IDS.map((id) => icon.upgrade(id)),
      ...ENEMY_IDS.map((id) => icon.enemy(id)),
      ...ENEMY_IDS.flatMap((id) => (ENEMIES[id].special ? [icon.special(ENEMIES[id].special.id)] : [])),
      ...HERO_CLASS_IDS.map((id) => icon.heroClass(id)),
      // A Druída usa Regeneração (Urso) ou Garras (Tigre) no lugar de "forma" (ver selectors/defense.ts).
      ...HERO_CLASS_IDS.map((id) => HERO_CLASSES[id].special.id)
        .filter((id) => id !== 'forma')
        .map((id) => icon.special(id)),
      icon.special('regeneracao'),
      icon.special('garras'),
      icon.heroClass('druida', 'urso'),
      icon.heroClass('druida', 'tigre'),
      ...TALENT_IDS.map((id) => icon.talent(id)),
      ...RELIC_IDS.map((id) => icon.relic(id)),
    ];
    expect(wanted.filter((n) => !ICON_SVGS.has(n))).toEqual([]);
  });

  it('todo ícone escrito direto nos componentes existe', () => {
    const names = literalIconNames();
    expect(names.length).toBeGreaterThan(20);
    expect(names.filter((n) => !ICON_SVGS.has(n))).toEqual([]);
  });
});

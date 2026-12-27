/**
 * Migrações pequenas da Fase 3, Bloco 6.
 *
 * 29 → 30 (v0.3.26): o Potencial sai de HP, ATQ e DEF e vai para os atributos.
 * Força herda o do ATQ; Constituição, a média do de HP e DEF (ela sobe os dois).
 */
import { REPUTATION } from '../../data/balance';
import { pointsForLevel } from '../reputation';

type Potential = Partial<Record<string, number>>;
type Holder = { potential?: Potential };

export function potentialToAttributes(data: Record<string, unknown>): Record<string, unknown> {
  const state = data.state as { heroes?: { team?: unknown; visitors?: unknown } } | undefined;
  const heroes = state?.heroes;
  const team = Array.isArray(heroes?.team) ? heroes.team.map(convertHero) : heroes?.team;
  const visitors = Array.isArray(heroes?.visitors)
    ? heroes.visitors.map((v: { hero?: unknown } | null) =>
        v && typeof v === 'object' ? { ...v, hero: convertHero(v.hero) } : v,
      )
    : heroes?.visitors;
  return {
    ...data,
    schemaVersion: 30,
    state: { ...state, schemaVersion: 30, heroes: heroes && { ...heroes, team, visitors } },
  };
}

function convertHero(hero: unknown): unknown {
  if (!hero || typeof hero !== 'object') return hero;
  const { potential, ...rest } = hero as Holder;
  if (!potential || typeof potential !== 'object') return hero;
  const { hp = 0, attack = 0, defense = 0, ...others } = potential;
  return { ...rest, potential: { ...others, strength: attack, constitution: (hp + defense) / 2 } };
}

/**
 * 30 → 31 (v0.3.28): os pontos de reputação começam nas vendas já feitas (1 ponto por venda,
 * até o nível máximo) e a demanda começa cheia.
 */
export function reputationLevels(data: Record<string, unknown>): Record<string, unknown> {
  const state = data.state as { reputation?: { sales?: unknown } } | undefined;
  const sales = typeof state?.reputation?.sales === 'number' ? state.reputation.sales : 0;
  const points = Math.min(sales * REPUTATION.pointsPerSale, pointsForLevel(REPUTATION.maxLevel, REPUTATION));
  const reputation = { ...state?.reputation, points, salesToday: {} };
  return { ...data, schemaVersion: 31, state: { ...state, schemaVersion: 31, reputation } };
}

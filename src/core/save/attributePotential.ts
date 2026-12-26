/**
 * Migração 29 → 30 (v0.3.26): o Potencial sai de HP, ATQ e DEF e vai para os atributos.
 * Força herda o do ATQ; Constituição, a média do de HP e DEF (ela sobe os dois).
 */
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

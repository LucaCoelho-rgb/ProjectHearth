/**
 * Inimigos da noite. Apenas dados: nenhuma lógica aqui.
 * Stats finais = base × (1 + Potencial sorteado na entrada) × bônus da raridade (mesma tabela dos
 * heróis) × escala da noite. Ver src/core/combat/wave.ts.
 */
import type { HeroStatId, HeroStats } from './heroes';
import type { RarityId } from './rarities';

export const ENEMY_IDS = ['esqueleto', 'zumbi', 'necromante', 'lich'] as const;
export type EnemyId = (typeof ENEMY_IDS)[number];

/** Habilidade especial de inimigo (usada a cada `every` ações). */
export type EnemySpecial =
  /** Invoca um inimigo (sem recompensa nem drop) no lugar do ataque. */
  | { id: 'invocar'; name: string; every: number; summon: EnemyId }
  /** Golpe em todos os heróis de pé, com `power` × ataque. */
  | { id: 'nova'; name: string; every: number; power: number }
  /**
   * Provoca os heróis no lugar do ataque: vai para a 1ª posição (os heróis batem no primeiro
   * inimigo) e recebe `reduction` a menos de dano dos golpes por `seconds` (renova, não acumula).
   */
  | { id: 'provocar'; name: string; every: number; reduction: number; seconds: number };

/** Efeito de um talento de vilão (Bloco 5). */
export type VillainEffect =
  /** Multiplica o stat final (depois da escala da noite). */
  | { kind: 'stat'; stat: HeroStatId; percent: number }
  /** Ao cair, `chance` de voltar com `hp` × HP máx., uma vez por noite. */
  | { kind: 'rise'; chance: number; hp: number }
  /** +`perAlly` de ATQ por outro inimigo do mesmo tipo vivo em campo, até `max`. */
  | { kind: 'legion'; perAlly: number; max: number }
  /** O herói atingido recebe `reduction` a menos de cura por `seconds`. */
  | { kind: 'healCut'; reduction: number; seconds: number }
  /** A habilidade especial também cura `fraction` do HP máx. */
  | { kind: 'specialHeal'; fraction: number }
  /** A habilidade especial sai a cada `every` ações. */
  | { kind: 'specialEvery'; every: number }
  /** Uma invocação em cada `nth` é `summon`. */
  | { kind: 'summonAlt'; nth: number; summon: EnemyId }
  /** Os invocados (e a escolta) entram com +`percent` de HP e ATQ. */
  | { kind: 'summonBoost'; percent: number }
  /** A habilidade especial deixa os heróis atingidos com −`reduction` de ATQ por `seconds`. */
  | { kind: 'specialWeaken'; reduction: number; seconds: number };

export interface VillainTalent {
  id: string;
  name: string;
  effect: VillainEffect;
}

export interface EnemyDef {
  id: EnemyId;
  name: string;
  rarity: RarityId;
  /** A partir desta noite o inimigo vem com outra raridade (ex.: Necromante vira raro). */
  upgrade?: { night: number; rarity: RarityId };
  base: HeroStats;
  /** Custo no orçamento da onda. */
  cost: number;
  /** Primeira noite em que pode aparecer. */
  unlockNight: number;
  /** Chefe: não entra no orçamento; aparece nas noites de chefe, no fim da onda. */
  boss: boolean;
  /** Ouro ao ser derrotado. */
  gold: number;
  /** XP dado a cada herói da noite ao ser derrotado (invocados não dão). */
  xp: number;
  special: EnemySpecial | null;
  /** Se entrar sem nenhum outro inimigo vivo em campo, chega com este inimigo invocado na frente. */
  escortWhenAlone?: EnemyId;
  /**
   * Talentos de vilão, em ordem: liberados nas noites de `COMBAT.villainTalents.nights` e
   * acumulando. Chefes liberam por aparição (ver `villainTalentsAt`).
   */
  talents: readonly VillainTalent[];
}

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  esqueleto: {
    id: 'esqueleto',
    name: 'Esqueleto',
    rarity: 'comum',
    base: { hp: 24, attack: 5, defense: 2, speed: 1 },
    cost: 1,
    unlockNight: 1,
    boss: false,
    gold: 1,
    xp: 10,
    special: null,
    talents: [
      { id: 'ossos_afiados', name: 'Ossos Afiados', effect: { kind: 'stat', stat: 'attack', percent: 0.2 } },
      { id: 'remontar', name: 'Remontar', effect: { kind: 'rise', chance: 0.25, hp: 0.3 } },
      { id: 'legiao', name: 'Legião', effect: { kind: 'legion', perAlly: 0.05, max: 0.25 } },
    ],
  },
  zumbi: {
    id: 'zumbi',
    name: 'Zumbi',
    rarity: 'incomum',
    base: { hp: 50, attack: 6, defense: 4, speed: 0.7 },
    cost: 2,
    unlockNight: 2,
    boss: false,
    gold: 3,
    xp: 20,
    special: { id: 'provocar', name: 'Provocar', every: 3, reduction: 0.15, seconds: 6 },
    talents: [
      { id: 'carne_podre', name: 'Carne Podre', effect: { kind: 'stat', stat: 'hp', percent: 0.25 } },
      { id: 'mordida_infecta', name: 'Mordida Infecta', effect: { kind: 'healCut', reduction: 0.3, seconds: 5 } },
      { id: 'horda', name: 'Horda', effect: { kind: 'specialHeal', fraction: 0.1 } },
    ],
  },
  necromante: {
    id: 'necromante',
    name: 'Necromante',
    rarity: 'incomum',
    upgrade: { night: 6, rarity: 'raro' },
    base: { hp: 36, attack: 5, defense: 3, speed: 0.9 },
    cost: 3,
    unlockNight: 3,
    boss: false,
    gold: 5,
    xp: 30,
    special: { id: 'invocar', name: 'Erguer os Mortos', every: 3, summon: 'esqueleto' },
    escortWhenAlone: 'esqueleto',
    talents: [
      { id: 'ritual_rapido', name: 'Ritual Rápido', effect: { kind: 'specialEvery', every: 2 } },
      { id: 'erguer_zumbi', name: 'Erguer Zumbi', effect: { kind: 'summonAlt', nth: 3, summon: 'zumbi' } },
      { id: 'elo_sombrio', name: 'Elo Sombrio', effect: { kind: 'summonBoost', percent: 0.3 } },
    ],
  },
  lich: {
    id: 'lich',
    name: 'Lich',
    rarity: 'epico',
    base: { hp: 140, attack: 9, defense: 10, speed: 0.8 },
    cost: 0,
    // Quem decide a noite do chefe é COMBAT.firstBossNight.
    unlockNight: 1,
    boss: true,
    gold: 20,
    xp: 100,
    special: { id: 'nova', name: 'Nova Sombria', every: 4, power: 0.6 },
    talents: [
      { id: 'filacteria', name: 'Filactéria', effect: { kind: 'rise', chance: 1, hp: 0.4 } },
      { id: 'nova_veloz', name: 'Nova Sombria a cada 3 ações', effect: { kind: 'specialEvery', every: 3 } },
      { id: 'definhar', name: 'Definhar', effect: { kind: 'specialWeaken', reduction: 0.2, seconds: 6 } },
    ],
  },
};

/** Ids de todos os talentos de vilão (validação do save). */
export const VILLAIN_TALENT_IDS = ENEMY_IDS.flatMap((id) => ENEMIES[id].talents.map((t) => t.id));

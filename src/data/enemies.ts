/**
 * Inimigos da noite. Apenas dados: nenhuma lógica aqui.
 * Stats finais = base × (1 + Potencial sorteado na entrada) × bônus da raridade (mesma tabela dos
 * heróis) × escala da noite. Ver src/core/combat/wave.ts.
 */
import type { CreatureTagId } from './creatureTags';
import type { HeroStatId, HeroStats } from './heroes';
import type { RarityId } from './rarities';

export const ENEMY_IDS = [
  'esqueleto',
  'zumbi',
  'necromante',
  'lich',
  'carnical',
  'espectro',
  'cavaleiro',
  'abominacao',
] as const;
export type EnemyId = (typeof ENEMY_IDS)[number];

/** Habilidade especial de inimigo (usada a cada `every` ações). */
export type EnemySpecial =
  /** Invoca um inimigo (sem recompensa nem drop) no lugar do ataque. */
  | { id: 'invocar'; name: string; every: number; summon: EnemyId }
  /**
   * Golpe em todos os heróis de pé, com `power` × ataque; com `healCut`, os atingidos recebem
   * menos cura por um tempo (Vômito Pútrido).
   */
  | { id: 'nova'; name: string; every: number; power: number; healCut?: { reduction: number; seconds: number } }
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
  | { kind: 'specialWeaken'; reduction: number; seconds: number }
  /** Os golpes ignoram esta fração da DEF (substitui a da base). */
  | { kind: 'pierce'; fraction: number }
  /** Cura `fraction` do dano que causa. */
  | { kind: 'lifesteal'; fraction: number }
  /** `chance` de evitar golpes e habilidades dos heróis (o sangramento que já corre não). */
  | { kind: 'dodge'; chance: number }
  /** Ao cair, os heróis de pé ficam com −`reduction` de ATQ por `seconds`. */
  | { kind: 'deathCurse'; reduction: number; seconds: number }
  /** Ao cair, solta `count` invocados (substitui o da base). */
  | { kind: 'deathSummon'; count: number };

export interface VillainTalent {
  id: string;
  name: string;
  /** Degrau em que libera (1 = noite 15 ou 1ª evolução); padrão: a posição na lista. */
  tier?: number;
  effect: VillainEffect;
}

export interface EnemyDef {
  id: EnemyId;
  /** Etiquetas (B5). */
  tags: readonly CreatureTagId[];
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
  /** Os golpes ignoram esta fração da DEF do herói (Garras Perfurantes). */
  pierce?: number;
  /** Ignora a provocação e ataca o herói com menor fração de vida (Assombrar). */
  targetsWeakest?: boolean;
  /** Os outros inimigos vivos têm +`defense` de DEF (Aura de Terror; auras não somam entre si). */
  aura?: { name: string; defense: number };
  /** Ao cair, solta `count` inimigos invocados. */
  onDeathSummon?: { name: string; enemyId: EnemyId; count: number };
  /** Chefe: a 1ª evolução vem nesta aparição (contando da noite `villainTalents.bossFromNight`). */
  evolvesFromAppearance?: number;
}

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  esqueleto: {
    id: 'esqueleto',
    tags: ['morto_vivo'],
    name: 'Esqueleto',
    rarity: 'comum',
    base: { hp: 24, attack: 5, defense: 2, speed: 1, strength: 100, constitution: 100, agility: 0 },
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
    tags: ['morto_vivo'],
    name: 'Zumbi',
    rarity: 'incomum',
    base: { hp: 50, attack: 6, defense: 4, speed: 0.7, strength: 100, constitution: 100, agility: 0 },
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
    tags: ['morto_vivo'],
    name: 'Necromante',
    rarity: 'incomum',
    upgrade: { night: 6, rarity: 'raro' },
    base: { hp: 36, attack: 5, defense: 3, speed: 0.9, strength: 100, constitution: 100, agility: 0 },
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
    tags: ['morto_vivo'],
    name: 'Lich',
    rarity: 'epico',
    base: { hp: 140, attack: 9, defense: 10, speed: 0.8, strength: 100, constitution: 100, agility: 0 },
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
  carnical: {
    id: 'carnical',
    tags: ['morto_vivo', 'carne'],
    name: 'Carniçal',
    rarity: 'incomum',
    base: { hp: 30, attack: 7, defense: 1, speed: 1.3, strength: 100, constitution: 100, agility: 0 },
    cost: 2,
    unlockNight: 12,
    boss: false,
    gold: 3,
    xp: 20,
    special: null,
    pierce: 0.5,
    talents: [
      { id: 'frenesi', name: 'Frenesi', effect: { kind: 'stat', stat: 'speed', percent: 0.2 } },
      { id: 'dilacerar', name: 'Dilacerar', effect: { kind: 'pierce', fraction: 0.75 } },
      { id: 'banquete', name: 'Banquete', effect: { kind: 'lifesteal', fraction: 0.3 } },
    ],
  },
  espectro: {
    id: 'espectro',
    tags: ['morto_vivo', 'espirito'],
    name: 'Espectro',
    rarity: 'incomum',
    upgrade: { night: 25, rarity: 'raro' },
    base: { hp: 28, attack: 8, defense: 2, speed: 1, strength: 100, constitution: 100, agility: 0 },
    cost: 3,
    unlockNight: 16,
    boss: false,
    gold: 5,
    xp: 30,
    special: null,
    targetsWeakest: true,
    talents: [
      { id: 'toque_gelido', name: 'Toque Gélido', effect: { kind: 'stat', stat: 'attack', percent: 0.2 } },
      { id: 'intangivel', name: 'Intangível', effect: { kind: 'dodge', chance: 0.2 } },
      { id: 'lamento', name: 'Lamento', effect: { kind: 'deathCurse', reduction: 0.15, seconds: 5 } },
    ],
  },
  cavaleiro: {
    id: 'cavaleiro',
    tags: ['morto_vivo'],
    name: 'Cavaleiro da Morte',
    rarity: 'raro',
    base: { hp: 90, attack: 10, defense: 12, speed: 0.7, strength: 100, constitution: 100, agility: 0 },
    cost: 6,
    unlockNight: 20,
    boss: false,
    gold: 10,
    xp: 60,
    special: { id: 'nova', name: 'Ceifar', every: 3, power: 0.5 },
    aura: { name: 'Aura de Terror', defense: 0.15 },
    // Surge na noite 20: sem talento na 15.
    talents: [
      {
        id: 'armadura_maldita',
        name: 'Armadura Maldita',
        tier: 2,
        effect: { kind: 'stat', stat: 'hp', percent: 0.25 },
      },
      { id: 'ceifar_veloz', name: 'Ceifar a cada 2 ações', tier: 3, effect: { kind: 'specialEvery', every: 2 } },
    ],
  },
  abominacao: {
    id: 'abominacao',
    tags: ['morto_vivo', 'carne'],
    name: 'Abominação',
    rarity: 'epico',
    base: { hp: 260, attack: 12, defense: 6, speed: 0.6, strength: 100, constitution: 100, agility: 0 },
    cost: 0,
    // Primeira noite de chefe em que pode aparecer; depois alterna com o Lich.
    unlockNight: 22,
    boss: true,
    gold: 20,
    xp: 100,
    special: { id: 'nova', name: 'Vômito Pútrido', every: 4, power: 0.5, healCut: { reduction: 0.3, seconds: 5 } },
    onDeathSummon: { name: 'Explosão de Carne', enemyId: 'zumbi', count: 3 },
    evolvesFromAppearance: 2,
    talents: [
      { id: 'carne_inchada', name: 'Carne Inchada', effect: { kind: 'stat', stat: 'hp', percent: 0.25 } },
      { id: 'ninhada', name: 'Ninhada', effect: { kind: 'deathSummon', count: 5 } },
      { id: 'vomito_veloz', name: 'Vômito a cada 3 ações', effect: { kind: 'specialEvery', every: 3 } },
    ],
  },
};

/** Ids de todos os talentos de vilão (validação do save). */
export const VILLAIN_TALENT_IDS = ENEMY_IDS.flatMap((id) => ENEMIES[id].talents.map((t) => t.id));

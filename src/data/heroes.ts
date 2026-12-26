/**
 * Classes de heróis e tabelas do recrutamento. Apenas dados: nenhuma lógica aqui.
 * Stats finais = base da classe → Potencial → raridade → fontes (nível, itens, relíquias)
 * → fome. Ver src/core/stats/compute.ts.
 */
import type { CreatureTagId } from './creatureTags';
import type { TagId } from './items';
import type { RarityId } from './rarities';

export const HERO_CLASS_IDS = ['barbaro', 'druida', 'sacerdote', 'paladino'] as const;
export type HeroClassId = (typeof HERO_CLASS_IDS)[number];

export const HERO_STAT_IDS = ['hp', 'attack', 'defense', 'speed', 'strength', 'constitution', 'agility'] as const;
export type HeroStatId = (typeof HERO_STAT_IDS)[number];
export type HeroStats = Record<HeroStatId, number>;

/** Nome de cada stat na interface. */
export const HERO_STAT_NAMES: Record<HeroStatId, string> = {
  hp: 'HP',
  attack: 'Ataque',
  defense: 'Defesa',
  speed: 'Velocidade',
  strength: 'Força',
  constitution: 'Constituição',
  agility: 'Agilidade',
};

/**
 * Regra de cada stat no cálculo (ver src/core/stats/compute.ts). Um atributo novo
 * (ex.: Intelecto, Agilidade) entra aqui e em `HERO_STAT_IDS`, sem mexer na fórmula.
 */
export interface HeroStatRule {
  /** Recebe o Potencial sorteado no nascimento do herói. */
  potential: boolean;
  /** Recebe o bônus da raridade. */
  rarity: boolean;
  /** Casas decimais do valor final. */
  decimals: number;
  /** Fração da faixa do Potencial que vale para este stat (padrão 1; velocidade 1/3 = ±15%). */
  potentialScale?: number;
}

/**
 * Regras dos heróis. Desde a v0.3.26 (Luca, 2026-12-26), Potencial, raridade, nível e Estandarte
 * sobem só os atributos (Força, Constituição, Agilidade); HP, ATQ e DEF saem deles (ver
 * `HeroConfig.attributes`). Velocidade: Potencial de ±15%, sem raridade.
 */
export const HERO_STAT_RULES: Record<HeroStatId, HeroStatRule> = {
  hp: { potential: false, rarity: false, decimals: 0 },
  attack: { potential: false, rarity: false, decimals: 0 },
  defense: { potential: false, rarity: false, decimals: 0 },
  speed: { potential: true, rarity: false, decimals: 2, potentialScale: 1 / 3 },
  strength: { potential: true, rarity: true, decimals: 0 },
  constitution: { potential: true, rarity: true, decimals: 0 },
  agility: { potential: true, rarity: true, decimals: 0 },
};

/**
 * Regras dos inimigos: ainda sem atributos (Luca, 2026-12-26), com Potencial e raridade direto
 * em HP, ATQ e DEF, como os heróis tinham até a v0.3.25.
 */
export const ENEMY_STAT_RULES: Record<HeroStatId, HeroStatRule> = {
  hp: { potential: true, rarity: true, decimals: 0 },
  attack: { potential: true, rarity: true, decimals: 0 },
  defense: { potential: true, rarity: true, decimals: 0 },
  speed: { potential: true, rarity: false, decimals: 2, potentialScale: 1 / 3 },
  strength: { potential: false, rarity: false, decimals: 0 },
  constitution: { potential: false, rarity: false, decimals: 0 },
  agility: { potential: false, rarity: false, decimals: 0 },
};

export type Gender = 'm' | 'f';

export interface HeroClassDef {
  id: HeroClassId;
  /** Etiquetas (B5). */
  tags: readonly CreatureTagId[];
  /** Nome da classe por gênero (ex.: Bárbaro / Bárbara). */
  names: Record<Gender, string>;
  /** Descrição curta da função (a habilidade em si entra no Bloco 4). */
  roleText: string;
  /** Tags de prato que a classe gosta: atraem a classe e pagam o upkeep. */
  likes: readonly TagId[];
  /**
   * Stats base. `speed` = velocidade da barra de ação (1 = normal). HP, ATQ e DEF são os de
   * atributo 100: com os atributos da classe, o herói nível 1 neutro fica igual à v0.3.25.
   */
  base: HeroStats;
  /** Inimigos miram primeiro em quem provoca (tanque). */
  taunt: boolean;
  /** Habilidade especial da classe no combate (Bloco 4). */
  special: HeroSpecial;
}

/**
 * Habilidade especial de cada classe. `every` = a cada quantas ações ela sai.
 * - golpe: ataque com `power` × ataque.
 * - escudo: escudo em todos os heróis de pé, igual a `power` × HP máximo de quem usa.
 * - cura: revive um aliado caído com `revive` do HP máximo; senão cura `power` do HP máximo
 *   de quem estiver abaixo de `below` da vida. Sem ninguém para cuidar, ataca e guarda a carga.
 * - forma: Druída troca sozinho entre Urso e Tigre a cada ação. A habilidade (a cada
 *   `every` ações) depende da forma: Urso = Regeneração (`bear.perSecond` do HP máximo por
 *   segundo durante `bear.seconds`, renova sem acumular); Tigre = Garras (ataque que deixa
 *   sangramento de `tiger.bleed` × dano ao longo de `tiger.seconds`, soma com o restante).
 */
export type HeroSpecial =
  | { id: 'golpe'; name: string; every: number; power: number }
  | { id: 'escudo'; name: string; every: number; power: number }
  | { id: 'cura'; name: string; every: number; power: number; revive: number; below: number }
  | {
      id: 'forma';
      name: string;
      every: number;
      bear: { name: string; perSecond: number; seconds: number };
      tiger: { name: string; bleed: number; seconds: number };
    };

export const HERO_CLASSES: Record<HeroClassId, HeroClassDef> = {
  barbaro: {
    id: 'barbaro',
    tags: ['selvagem'],
    names: { m: 'Bárbaro', f: 'Bárbara' },
    roleText: 'Dano',
    likes: ['picante'],
    base: { hp: 150, attack: 14, defense: 5.43, speed: 1.1, strength: 100, constitution: 60, agility: 60 },
    taunt: false,
    special: { id: 'golpe', name: 'Golpe Brutal', every: 4, power: 2.5 },
  },
  druida: {
    id: 'druida',
    tags: ['selvagem'],
    names: { m: 'Druída', f: 'Druída' },
    roleText: 'Urso (tanque) / Tigre (dano)',
    likes: ['terroso'],
    base: { hp: 125, attack: 14.29, defense: 9.22, speed: 1, strength: 70, constitution: 80, agility: 40 },
    taunt: false,
    special: {
      id: 'forma',
      name: 'Urso / Tigre',
      every: 4,
      bear: { name: 'Regeneração', perSecond: 0.01, seconds: 10 },
      tiger: { name: 'Garras', bleed: 0.5, seconds: 5 },
    },
  },
  sacerdote: {
    id: 'sacerdote',
    tags: ['sagrado'],
    names: { m: 'Sacerdote', f: 'Sacerdotisa' },
    roleText: 'Cura',
    likes: ['doce'],
    base: { hp: 116.67, attack: 15, defense: 5.43, speed: 1, strength: 40, constitution: 60, agility: 20 },
    taunt: false,
    special: { id: 'cura', name: 'Luz Restauradora', every: 3, power: 0.3, revive: 0.35, below: 0.7 },
  },
  paladino: {
    id: 'paladino',
    tags: ['sagrado'],
    names: { m: 'Paladino', f: 'Paladina' },
    roleText: 'Tanque',
    likes: ['picante', 'salgado'],
    base: { hp: 130, attack: 13.33, defense: 12, speed: 0.9, strength: 60, constitution: 100, agility: 20 },
    taunt: true,
    special: { id: 'escudo', name: 'Escudo Sagrado', every: 4, power: 0.2 },
  },
};

/** Ajustes por raridade do herói. */
export interface HeroRarityDef {
  /** Bônus da raridade (fração), aplicado depois do Potencial nos stats cuja regra pede. */
  statBonus: number;
  /** Taxa em ouro para recrutar. */
  recruitFee: number;
  /** Ouro de manutenção por dia, além do prato. */
  goldUpkeep: number;
  /** Ouro para reviver um herói caído (de Dia). */
  reviveCost: number;
}

export const HERO_RARITIES: Record<RarityId, HeroRarityDef> = {
  comum: { statBonus: 0, recruitFee: 0, goldUpkeep: 0, reviveCost: 30 },
  incomum: { statBonus: 0.15, recruitFee: 10, goldUpkeep: 2, reviveCost: 60 },
  raro: { statBonus: 0.3, recruitFee: 25, goldUpkeep: 5, reviveCost: 100 },
  epico: { statBonus: 0.5, recruitFee: 50, goldUpkeep: 10, reviveCost: 160 },
};

/** Nomes sorteados para os heróis. */
export const HERO_NAMES: Record<Gender, readonly string[]> = {
  m: ['Aldo', 'Bran', 'Caio', 'Doran', 'Edric', 'Fábio', 'Gunnar', 'Heitor', 'Ivo', 'Jack', 'Joran', 'Lauro', 'Otto'],
  f: ['Alba', 'Brida', 'Cora', 'Dália', 'Elga', 'Freya', 'Gaia', 'Hilda', 'Iara', 'Lis', 'Maren', 'Olívia', 'Qiqi'],
};

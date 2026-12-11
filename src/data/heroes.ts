/**
 * Classes de heróis e tabelas do recrutamento. Apenas dados: nenhuma lógica aqui.
 * Stats finais = base da classe + modificadores (raridade hoje; raças, equipamentos e
 * upgrades depois). Ver src/core/heroes.ts.
 */
import type { TagId } from './items';
import type { RarityId } from './rarities';

export const HERO_CLASS_IDS = ['barbaro', 'druida', 'sacerdote', 'paladino'] as const;
export type HeroClassId = (typeof HERO_CLASS_IDS)[number];

export type HeroRole = 'dps' | 'tank' | 'healer' | 'hybrid';

export const HERO_STAT_IDS = ['hp', 'attack', 'defense', 'speed'] as const;
export type HeroStatId = (typeof HERO_STAT_IDS)[number];
export type HeroStats = Record<HeroStatId, number>;

export type Gender = 'm' | 'f';

export interface HeroClassDef {
  id: HeroClassId;
  /** Nome da classe por gênero (ex.: Bárbaro / Bárbara). */
  names: Record<Gender, string>;
  role: HeroRole;
  /** Descrição curta da função (a habilidade em si entra no Bloco 4). */
  roleText: string;
  /** Tags de prato que a classe gosta: atraem a classe e pagam o upkeep. */
  likes: readonly TagId[];
  /** Stats base. `speed` = velocidade da barra de ação (1 = normal), usada no Bloco 4. */
  base: HeroStats;
}

export const HERO_CLASSES: Record<HeroClassId, HeroClassDef> = {
  barbaro: {
    id: 'barbaro',
    names: { m: 'Bárbaro', f: 'Bárbara' },
    role: 'dps',
    roleText: 'Dano',
    likes: ['picante'],
    base: { hp: 90, attack: 14, defense: 4, speed: 1.1 },
  },
  druida: {
    id: 'druida',
    names: { m: 'Druída', f: 'Druída' },
    role: 'hybrid',
    roleText: 'Urso (tanque) / Tigre (dano)',
    likes: ['terroso'],
    base: { hp: 100, attack: 10, defense: 8, speed: 1 },
  },
  sacerdote: {
    id: 'sacerdote',
    names: { m: 'Sacerdote', f: 'Sacerdotisa' },
    role: 'healer',
    roleText: 'Cura',
    likes: ['doce'],
    base: { hp: 70, attack: 6, defense: 4, speed: 1 },
  },
  paladino: {
    id: 'paladino',
    names: { m: 'Paladino', f: 'Paladina' },
    role: 'tank',
    roleText: 'Tanque',
    likes: ['picante', 'salgado'],
    base: { hp: 130, attack: 8, defense: 12, speed: 0.9 },
  },
};

/** Ajustes por raridade do herói. */
export interface HeroRarityDef {
  /** Bônus percentual em todos os stats (vira um modificador de fonte "raridade"). */
  statBonus: number;
  /** Taxa em ouro para recrutar. */
  recruitFee: number;
  /** Ouro de manutenção por dia, além do prato. */
  goldUpkeep: number;
}

export const HERO_RARITIES: Record<RarityId, HeroRarityDef> = {
  comum: { statBonus: 0, recruitFee: 0, goldUpkeep: 0 },
  incomum: { statBonus: 0.15, recruitFee: 10, goldUpkeep: 2 },
  raro: { statBonus: 0.3, recruitFee: 25, goldUpkeep: 5 },
  epico: { statBonus: 0.5, recruitFee: 50, goldUpkeep: 10 },
};

/** Nomes sorteados para os heróis. */
export const HERO_NAMES: Record<Gender, readonly string[]> = {
  m: ['Aldo', 'Bran', 'Caio', 'Doran', 'Edric', 'Fábio', 'Gunnar', 'Heitor', 'Ivo', 'Joran', 'Lauro', 'Otto'],
  f: ['Alba', 'Brisa', 'Cora', 'Dália', 'Elga', 'Freya', 'Gaia', 'Hilda', 'Iara', 'Lis', 'Maren', 'Nina'],
};

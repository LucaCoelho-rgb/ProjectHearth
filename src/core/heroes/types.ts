/** Tipos dos heróis: herói, visitante, estado da equipe, configuração e tabelas. */
import type { GearPropertyRules } from '../../data/equipment';
import type { ReputationConfig } from '../reputation';
import type { GearSlotId } from '../../data/equipment';
import type { ItemDef, ItemId } from '../../data/items';
import type { EquippedItem, GearTables } from '../equipment';
import type { Gender, HeroClassDef, HeroClassId, HeroRarityDef, HeroStatId, HeroStatRule } from '../../data/heroes';
import type { StatPotential } from '../stats';
import type { LevelingConfig } from './leveling';
import type { PotentialConfig } from './potential';
import type { TalentCatalog } from '../talents';
import type { RarityDef, RarityId } from '../../data/rarities';
import type { RecipeDef, RecipeId } from '../../data/recipes';

export interface Hero {
  id: number;
  classId: HeroClassId;
  gender: Gender;
  name: string;
  rarity: RarityId;
  /**
   * Potencial por stat, sorteado quando o herói aparece para recrutar (fração da base;
   * 0 = neutro). Fixo durante a run. Heróis de saves antigos ficam neutros.
   */
  potential: StatPotential;
  /** Nível na run atual (começa em 1). */
  level: number;
  /** XP acumulado no nível atual. */
  xp: number;
  /** Talentos aprendidos na run (ids de src/data/talents.ts), na ordem em que foram comprados. */
  talents: string[];
  /** Equipamento em cada slot (null = vazio). Some com a run, junto com o herói. */
  equipment: Record<GearSlotId, EquippedItem | null>;
  /** Ficou sem o prato do upkeep: luta com fome esta noite. */
  hungry: boolean;
  /** Caiu em combate: não luta nem paga upkeep até ser revivido. */
  dead: boolean;
  /** Recém-recrutado: a refeição da visita paga o upkeep (prato e ouro) da 1ª noite. */
  mealCredit: boolean;
  /** Efeitos com prazo (B1); sem a chave = nenhum. */
  effects?: NightEffect[] | undefined;
}

/**
 * Efeito com prazo (B1): um modificador de stat que vale por algumas noites e aparece na
 * ficha com a fonte. A fonte não pode começar com "equip" nem "relíquia" (cairia em outro grupo).
 * shortcut: só heróis por enquanto; taverna, clientes e onda entram quando o primeiro evento precisar.
 */
export interface NightEffect {
  source: string;
  stat: HeroStatId;
  flat?: number | undefined;
  percent?: number | undefined;
  /** Noites que ainda vale, contando a próxima; cai no amanhecer em que chega a 0. */
  nights: number;
}

/** Herói visitando a taverna. */
export interface HeroVisitor {
  hero: Hero;
  /**
   * waiting = esperando um prato que goste no cardápio; ordered = com o prato, esperando o
   * atendimento; eating = comendo; ready = pode ser recrutado até a noite (libera o lugar).
   */
  status: 'waiting' | 'ordered' | 'eating' | 'ready';
  /** Segundos restantes de espera (waiting), de atendimento (ordered) ou de refeição (eating). */
  timeLeft: number;
  /** Senha na fila de atendimento (compartilhada com os clientes); 0 antes de pedir. */
  ticket: number;
  /** Ouro que paga ao terminar de comer. */
  price: number;
  /** Prato que está comendo (ou comeu). */
  dishId: ItemId | null;
  /**
   * Chegou tarde demais para comer antes da noite: pernoita na taverna. De noite pode comer,
   * mas não ser recrutado; ao amanhecer volta a esperar um prato (precisa comer de novo).
   */
  overnight: boolean;
}

export interface HeroesState {
  /** Equipe recrutada. */
  team: Hero[];
  visitors: HeroVisitor[];
  /** Segundos até a próxima chance de aparecer um herói (só corre de Dia). */
  nextHeroIn: number;
  /** Próximo id de herói. */
  nextId: number;
  /** O herói garantido do Dia 1 já apareceu. */
  guaranteedDone: boolean;
}

export interface HeroConfig {
  /** Primeira chance de herói no Dia, em segundos. */
  firstArrivalSeconds: number;
  /** Intervalo entre chances seguintes. */
  arrivalSeconds: number;
  /** Chance de um herói aparecer em cada oportunidade. */
  arrivalChance: number;
  /** Quanto um herói espera por um prato antes de ir embora. */
  waitSeconds: number;
  eatingSeconds: number;
  /** Peso extra da classe por tag que ela gosta presente no cardápio (base 1). */
  tagWeightBonus: number;
  teamLimit: number;
  /** Penalidade de ataque de quem passa a noite com fome. */
  hungryAttackPercent: number;
  /** Herói garantido do Dia 1 (gosta do prato inicial). */
  guaranteed: { classId: HeroClassId; rarity: RarityId };
  /** Σ% extra nos atributos (0 sem relíquias; definido pelo Estandarte Antigo). */
  relicStatPercent: number;
  /**
   * Atributos → stats: ATQ × Força ÷ referência, HP × Constituição ÷ referência e DEF com
   * `defenseShare` do ganho da Constituição.
   */
  attributes: { reference: number; defenseShare: number };
}

export interface HeroTables {
  classes: Record<HeroClassId, HeroClassDef>;
  heroRarities: Record<RarityId, HeroRarityDef>;
  statRules: Record<HeroStatId, HeroStatRule>;
  /** Regras dos inimigos (ainda sem atributos). */
  enemyStatRules: Record<HeroStatId, HeroStatRule>;
  heroNames: Record<Gender, readonly string[]>;
  heroes: HeroConfig;
  leveling: LevelingConfig;
  potential: PotentialConfig;
  talents: TalentCatalog;
  rarities: Record<RarityId, RarityDef>;
  recipes: Record<RecipeId, RecipeDef>;
  items: Record<ItemId, ItemDef>;
  gear: GearTables['gear'];
  gearRules: GearTables['gearRules'];
  gearProperties: GearPropertyRules;
  reputation: ReputationConfig;
}

export function createHeroes(config: HeroConfig): HeroesState {
  return { team: [], visitors: [], nextHeroIn: config.firstArrivalSeconds, nextId: 1, guaranteedDone: false };
}

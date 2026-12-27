/** Tipos do combate: configuração, unidades, estado da noite e relatório. */
import type { EnemyId } from '../../data/enemies';
import type { HeroClassId } from '../../data/heroes';
import type { RarityId } from '../../data/rarities';
import type { RecipeId } from '../../data/recipes';
import type { SimulationConfig } from '../loop';

export interface CombatConfig {
  /** Segundos para encher a barra de ação com velocidade 1. */
  actionSeconds: number;
  /** Constante de armadura A em A/(A + defesa): dano recebido e vazamento para a taverna. */
  armor: number;
  /** Variação de cada golpe/cura/escudo: fator sorteado entre 1−variance e 1+variance. */
  variance: number;
  tavernMaxHp: number;
  /** Orçamento da onda = base + porNoite × noite; na noite depois de um chefe, tira `afterBossCut` (0,25 = −25%). */
  waveBudget: { base: number; perNight: number; afterBossCut: number };
  /** Primeiro inimigo entra aos X s da noite; os outros, a cada Y s. */
  firstSpawnSeconds: number;
  spawnIntervalSeconds: number;
  /**
   * O intervalo de entrada encolhe com as noites: a partir de `fromNight`, −`perNight` s por
   * noite, até `minSeconds`. Assim a onda inteira chega mesmo nas noites longas.
   */
  spawnIntervalDecay: { fromNight: number; perNight: number; minSeconds: number };
  /** Todo golpe causa pelo menos esta fração do ataque bruto (defesa alta não dá imunidade). */
  minDamageFraction: number;
  /** Crítico pela Agilidade: chance = base + porAgilidade × Agi; dano = base + porAgilidade × Agi (×). */
  crit: { baseChance: number; chancePerAgility: number; baseDamage: number; damagePerAgility: number };
  /**
   * Ao amanhecer, cada inimigo que sobrou (em campo ou na fila) bate na taverna com
   * `fraction` × ATQ (reduzido pelo Reforço). 0 desliga.
   */
  dawnSurvivorHit: number;
  /**
   * Potencial dos inimigos (Bloco 5): mesma curva dos heróis, com teto pela noite. O lado positivo
   * cresce de 0 (noite 1) até `range` (noite `positiveFullNight`); o negativo fica em −`range` até
   * `negativeFadeStart` e some em `negativeFadeEnd`. Separado do Potencial dos heróis para as
   * relíquias (Sangue Nobre) não mexerem nos inimigos.
   */
  enemyPotential: {
    range: number;
    negativeChance: number;
    positiveExponent: number;
    positiveFullNight: number;
    negativeFadeStart: number;
    negativeFadeEnd: number;
  };
  /** Escala de HP e ataque dos inimigos por noite depois da primeira (0.07 = +7%/noite). */
  scalingPerNight: number;
  /** Da noite `fromNight` em diante, cada noite soma `perNight` no lugar de `scalingPerNight`. */
  lateScaling: { fromNight: number; perNight: number };
  /**
   * Talentos de vilão (Bloco 5): o inimigo tem o 1º, 2º e 3º talento a partir das noites de
   * `nights`. Chefes liberam um por aparição em noites ≥ `bossFromNight`.
   */
  villainTalents: { nights: readonly number[]; bossFromNight: number };
  /** Primeira noite de chefe; depois, a cada `bossEvery` noites. */
  firstBossNight: number;
  bossEvery: number;
  /** A noite acaba assim que a onda inteira cai (a duração da Noite vira o teto). */
  endNightWhenWaveCleared: boolean;
  /** Máximo de inimigos de pé ao mesmo tempo (limita invocações). */
  maxEnemies: number;
  /** Ouro por vencer a noite = base + porNoite × noite. */
  victoryGold: { base: number; perNight: number };
  /** Linhas guardadas do registro de combate. */
  logSize: number;
  /** Formas do Druída: percentuais aplicados sobre os stats da noite. */
  forms: {
    urso: { defense: number };
    tigre: { attack: number; speed: number };
    /** Vira Urso abaixo desta fração de vida, mesmo com outro tanque de pé. */
    bearBelow: number;
  };
  /** Receitas liberadas ao sobreviver à noite N. */
  recipeUnlocks: readonly { night: number; recipeId: RecipeId }[];
}

export interface WaveEntry {
  enemyId: EnemyId;
  rarity: RarityId;
}

export type DruidForm = 'urso' | 'tigre';

export interface Combatant {
  uid: number;
  side: 'hero' | 'enemy';
  /** Herói da equipe (lado hero). */
  heroId: number | null;
  classId: HeroClassId | null;
  enemyId: EnemyId | null;
  name: string;
  rarity: RarityId;
  maxHp: number;
  hp: number;
  attack: number;
  defense: number;
  speed: number;
  /** Barra de ação, de 0 a 1. */
  bar: number;
  /** Ações desde a última habilidade especial. */
  charge: number;
  /** Absorve dano antes do HP. */
  shield: number;
  form: DruidForm | null;
  /** Invocado por outro inimigo: não dá ouro nem drop. */
  summoned: boolean;
  /** Cura contínua (Regeneração do Druída Urso): HP por segundo e segundos restantes. */
  regen: TimedEffect | null;
  /** Dano contínuo (sangramento das Garras do Druída Tigre). */
  bleed: TimedEffect | null;
  /** Provocação do Zumbi: fração de dano reduzida e segundos restantes. */
  taunt: TauntEffect | null;
  /** Talentos do herói, ou os talentos de vilão liberados do inimigo. */
  talents: string[];
  /** Já usou o Imortal nesta noite. */
  undyingUsed: boolean;
  /** Segundos sem receber dano (Imortal). */
  invulnerable: number;
  /** Definhar: ATQ do inimigo reduzido por um tempo. */
  weaken: TauntEffect | null;
  /** Nota do Potencial do inimigo, de 0 a 1 (0,5 = neutro); null nos heróis. */
  potential: number | null;
  /** Mordida Infecta: cura recebida reduzida por um tempo. */
  healCut: TauntEffect | null;
  /** Invocações feitas nesta noite (Erguer Zumbi). */
  summons: number;
  /** Itens que o inimigo veste (0 a 3; sempre 0 nos heróis, cujos itens já entram nos stats). */
  gear: number;
  /** Chance de crítico nos golpes (0 a 1) e multiplicador do dano crítico, da Agilidade. */
  critChance: number;
  critDamage: number;
}

export interface TauntEffect {
  reduction: number;
  left: number;
}

export interface TimedEffect {
  perSecond: number;
  left: number;
}

export interface PendingSpawn extends WaveEntry {
  /** Segundos até entrar. */
  in: number;
}

/** Tipos de linha do registro de combate (lista usada também para validar o save). */
export const COMBAT_LOG_KINDS = [
  'hit',
  'special',
  'down',
  'heal',
  'revive',
  'shield',
  'summon',
  'form',
  'tavern',
  'regen',
  'bleed-down',
  'taunt',
  'escort',
  'undying',
  'rise',
  'curse',
  'dodge',
] as const;

export type CombatLogKind = (typeof COMBAT_LOG_KINDS)[number];

export interface CombatLogEntry {
  kind: CombatLogKind;
  actor: string;
  target?: string | undefined;
  amount?: number | undefined;
  ability?: string | undefined;
  /** Duração do efeito, em segundos (Regeneração). */
  seconds?: number | undefined;
  /** Golpe crítico. */
  crit?: boolean | undefined;
}

export interface CombatState {
  night: number;
  heroes: Combatant[];
  enemies: Combatant[];
  pending: PendingSpawn[];
  nextUid: number;
  log: CombatLogEntry[];
  kills: number;
  /** Ouro ganho nesta noite (inimigos derrotados). */
  gold: number;
  /** XP ganho nesta noite: cada herói que começou a noite recebe tudo no amanhecer. */
  xp: number;
  drops: number;
  tavernDamage: number;
}

export interface NightReport {
  night: number;
  /** Todos os inimigos derrotados antes do amanhecer. */
  won: boolean;
  kills: number;
  /** Ouro dos inimigos + bônus de vitória. */
  gold: number;
  /** XP que cada herói da noite recebeu. */
  xp: number;
  /** Heróis que subiram de nível no amanhecer, com o nível novo. */
  levelUps: { name: string; level: number }[];
  drops: number;
  /** Dano total na taverna nesta noite, incluindo o do amanhecer. */
  tavernDamage: number;
  /** Inimigos que sobraram no amanhecer e bateram na taverna. */
  dawnSurvivors: number;
  /** Parte de `tavernDamage` causada por eles. */
  dawnDamage: number;
  /** Nomes dos heróis que caíram. */
  fallen: string[];
  unlocked: RecipeId[];
}

export interface DefenseState {
  tavernHp: number;
  tavernMaxHp: number;
  nightsSurvived: number;
  /** Onda da próxima noite (sorteada no amanhecer). */
  nextWave: WaveEntry[];
  combat: CombatState | null;
  lastReport: NightReport | null;
  /** HP da taverna chegou a 0: a partida acabou. */
  defeated: boolean;
}

export type CombatTables = Pick<
  SimulationConfig,
  | 'combat'
  | 'enemies'
  | 'classes'
  | 'heroRarities'
  | 'heroes'
  | 'items'
  | 'inventory'
  | 'statRules'
  | 'enemyStatRules'
  | 'reputation'
  | 'leveling'
  | 'talents'
  | 'gear'
  | 'gearRules'
  | 'gearProperties'
>;

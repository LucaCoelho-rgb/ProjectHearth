/**
 * Forma do save, validada com zod. O `parse` também descarta campos desconhecidos
 * (lixo vindo de um import), então não é preciso copiar campo a campo.
 * Regras que cruzam campos ficam nos `refine`. Números do balanceamento (slots, níveis máximos,
 * limite da equipe, tamanho da pilha) não entram aqui: quem ajusta o save a eles é `fitToBalance`.
 */
import { z } from 'zod';
import { AREA_IDS } from '../../data/areas';
import { ENEMY_IDS, VILLAIN_TALENT_IDS } from '../../data/enemies';
import { GEAR_IDS, GEAR_SLOT_IDS } from '../../data/equipment';
import { HERO_CLASS_IDS, HERO_STAT_IDS } from '../../data/heroes';
import { ITEMS, ITEM_IDS } from '../../data/items';
import { RARITY_IDS } from '../../data/rarities';
import { RECIPES, RECIPE_IDS } from '../../data/recipes';
import { RELICS } from '../../data/relics';
import { TALENT_IDS } from '../../data/talents';
import { UPGRADE_IDS } from '../../data/upgrades';
import { COMBAT_LOG_KINDS } from '../combat';
import { GENERATOR_IDS, PHASE_IDS, RESOURCE_IDS, SCHEMA_VERSION } from '../state';

const nonNegative = z.number().min(0);
const nonNegativeInt = z.int().min(0);
const rarity = z.enum(RARITY_IDS);
const itemId = z.enum(ITEM_IDS);
const recipeId = z.enum(RECIPE_IDS);

/** Objeto com uma chave por id, todas obrigatórias. */
function recordOf<const K extends readonly [string, ...string[]], T extends z.ZodType>(ids: K, value: T) {
  return z.object(Object.fromEntries(ids.map((id) => [id, value])) as { [P in K[number]]: T });
}

// --- Estoque, cozinha, cardápio e salão ---

const statId = z.enum(HERO_STAT_IDS);
/** Propriedades sorteadas de um equipamento (B4). */
const gearProps = z
  .array(z.object({ stat: z.enum([...HERO_STAT_IDS, 'critChance', 'critDamage']), flat: z.number() }))
  .optional();
const enchant = z.string().optional();

const itemStack = z
  .object({ itemId, rarity, quantity: z.int().min(1), level: z.int().min(1).optional(), props: gearProps, enchant })
  .refine((s) => ITEMS[s.itemId].rarities.includes(s.rarity), 'raridade que o item não tem')
  // Equipamento: sempre com nível e sozinho no slot; os outros itens nunca têm nível.
  .refine(
    (s) =>
      ITEMS[s.itemId].kind === 'gear'
        ? s.level !== undefined && s.quantity === 1
        : s.level === undefined && s.props === undefined && s.enchant === undefined,
    'equipamento sem nível ou empilhado',
  );

const cookOrder = z.object({
  recipeId,
  rarity,
  ingredients: z.array(z.object({ itemId, rarity, quantity: nonNegativeInt })),
  remaining: nonNegative,
});

const kitchen = z.object({
  timeMultiplier: z.number().positive(),
  queue: z.array(cookOrder).refine((q) => q.every((o) => RECIPES[o.recipeId].category === 'dish'), 'só pratos'),
  drinks: z.array(cookOrder).refine((q) => q.every((o) => RECIPES[o.recipeId].category === 'drink'), 'só bebidas'),
});

const menuEntry = z.object({
  recipeId,
  prices: z.partialRecord(rarity, z.int().min(1)),
});

const tavern = z.object({
  nextCustomerIn: nonNegative,
  diners: z.array(
    z.object({
      items: z.array(z.object({ itemId, rarity, price: nonNegative })).min(1),
      price: nonNegative,
      status: z.enum(['ordered', 'eating']),
      ticket: nonNegativeInt,
      remaining: nonNegative,
    }),
  ),
  nextTicket: nonNegativeInt,
});

const generator = z
  .object({
    owned: nonNegativeInt,
    firstActionDone: z.boolean(),
    timers: z.array(nonNegative),
    areas: z.array(z.enum(AREA_IDS)),
  })
  .refine((g) => g.timers.length === g.owned && g.areas.length === g.owned, 'uma área e um tempo por unidade');

// --- Heróis ---

const talentId = z.enum(TALENT_IDS as [string, ...string[]]);

const hero = z.object({
  id: nonNegativeInt,
  classId: z.enum(HERO_CLASS_IDS),
  gender: z.enum(['m', 'f']),
  name: z.string(),
  rarity,
  potential: z.partialRecord(z.enum(HERO_STAT_IDS), z.number()),
  level: z.int().min(1),
  xp: nonNegative,
  talents: z.array(talentId),
  equipment: recordOf(
    GEAR_SLOT_IDS,
    z.object({ itemId: z.enum(GEAR_IDS), rarity, level: z.int().min(1), props: gearProps, enchant }).nullable(),
  ),
  /** Efeitos com prazo (B1). */
  effects: z
    .array(
      z.object({
        source: z.string(),
        stat: statId,
        flat: z.number().optional(),
        percent: z.number().optional(),
        nights: z.int().min(1),
      }),
    )
    .optional(),
  hungry: z.boolean(),
  dead: z.boolean(),
  mealCredit: z.boolean(),
});

const heroes = z.object({
  team: z.array(hero),
  visitors: z.array(
    z.object({
      hero,
      status: z.enum(['waiting', 'ordered', 'eating', 'ready']),
      timeLeft: nonNegative,
      price: nonNegative,
      dishId: itemId.nullable(),
      ticket: nonNegativeInt,
      overnight: z.boolean(),
    }),
  ),
  nextHeroIn: nonNegative,
  nextId: nonNegativeInt,
  guaranteedDone: z.boolean(),
});

// --- Combate e defesa ---

const waveEntry = z.object({ enemyId: z.enum(ENEMY_IDS), rarity });
const effect = z.object({ perSecond: nonNegative, left: nonNegative }).nullable();
const taunt = z.object({ reduction: nonNegative, left: nonNegative }).nullable();

const combatant = z
  .object({
    uid: nonNegativeInt,
    side: z.enum(['hero', 'enemy']),
    heroId: nonNegativeInt.nullable(),
    classId: z.enum(HERO_CLASS_IDS).nullable(),
    enemyId: z.enum(ENEMY_IDS).nullable(),
    name: z.string(),
    rarity,
    maxHp: nonNegative,
    hp: nonNegative,
    attack: nonNegative,
    defense: nonNegative,
    speed: nonNegative,
    bar: nonNegative,
    charge: nonNegativeInt,
    shield: nonNegative,
    form: z.enum(['urso', 'tigre']).nullable(),
    summoned: z.boolean(),
    regen: effect,
    bleed: effect,
    taunt,
    // Herói: talentos da árvore; inimigo: talentos de vilão.
    talents: z.array(z.union([talentId, z.enum(VILLAIN_TALENT_IDS as [string, ...string[]])])),
    undyingUsed: z.boolean(),
    invulnerable: nonNegative,
    weaken: taunt,
    healCut: taunt,
    summons: nonNegativeInt,
    potential: z.number().min(0).max(1).nullable(),
    gear: z.int().min(0).max(3),
    critChance: z.number().min(0).max(1),
    critDamage: nonNegative,
  })
  .refine(
    (u) => (u.side === 'hero' ? u.classId !== null && u.heroId !== null : u.enemyId !== null),
    'herói precisa de classe; inimigo, de id',
  );

const combat = z.object({
  night: nonNegativeInt,
  heroes: z.array(combatant),
  enemies: z.array(combatant),
  pending: z.array(waveEntry.extend({ in: nonNegative })),
  nextUid: nonNegativeInt,
  log: z.array(
    z.object({
      kind: z.enum(COMBAT_LOG_KINDS),
      actor: z.string(),
      target: z.string().optional(),
      amount: z.number().optional(),
      ability: z.string().optional(),
      seconds: z.number().optional(),
      crit: z.boolean().optional(),
    }),
  ),
  kills: nonNegativeInt,
  gold: nonNegative,
  xp: nonNegative,
  drops: nonNegativeInt,
  tavernDamage: nonNegative,
});

const report = z.object({
  night: nonNegativeInt,
  won: z.boolean(),
  kills: nonNegativeInt,
  gold: nonNegative,
  xp: nonNegative,
  levelUps: z.array(z.object({ name: z.string(), level: z.int().min(1) })),
  drops: nonNegativeInt,
  tavernDamage: nonNegative,
  dawnSurvivors: nonNegativeInt,
  dawnDamage: nonNegative,
  fallen: z.array(z.string()),
  unlocked: z.array(recipeId),
});

const defense = z
  .object({
    tavernHp: nonNegative,
    tavernMaxHp: z.number().positive(),
    nightsSurvived: nonNegativeInt,
    nextWave: z.array(waveEntry),
    combat: combat.nullable(),
    lastReport: report.nullable(),
    defeated: z.boolean(),
  })
  .refine((d) => d.tavernHp <= d.tavernMaxHp, 'HP da taverna acima do máximo');

// --- Estado completo ---

const stats = z.object({
  itemsCollected: nonNegativeInt,
  itemsLost: nonNegativeInt,
  customersPassed: nonNegativeInt,
  customersServed: nonNegativeInt,
  customersTurnedAway: nonNegativeInt,
  goldEarned: nonNegative,
  dishesCooked: nonNegativeInt,
  totalGold: nonNegative,
  enemiesDefeated: nonNegativeInt,
  bossesDefeated: nonNegativeInt,
  heroesRecruited: nonNegativeInt,
});

const upgrades = recordOf(UPGRADE_IDS, nonNegativeInt);

const meta = z.object({
  prestigePoints: nonNegative,
  relics: z
    .record(z.string(), z.int().min(1))
    .refine((r) => Object.keys(r).every((id) => id in RELICS), 'relíquia desconhecida'),
  records: z.object({ runs: nonNegativeInt, bestScore: nonNegative, bestNights: nonNegativeInt }),
});

const gameState = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    resources: recordOf(RESOURCE_IDS, nonNegative),
    generators: recordOf(GENERATOR_IDS, generator),
    collectionArea: z.enum(AREA_IDS),
    inventory: z.array(itemStack.nullable()),
    knownRecipes: z.array(recipeId),
    menu: z.array(menuEntry.nullable()),
    drinkMenu: z.array(menuEntry.nullable()),
    staff: z.object({ waiters: nonNegativeInt }),
    tavern,
    kitchen,
    heroes,
    defense,
    upgrades,
    reputation: z.object({
      sales: nonNegativeInt,
      points: z.number().min(0),
      salesToday: z.partialRecord(z.string(), nonNegativeInt),
    }),
    clock: z.object({ phase: z.enum(PHASE_IDS), phaseRemaining: nonNegative, dayNumber: z.int().min(1) }),
    isPaused: z.boolean(),
    rngSeed: nonNegativeInt.max(0xffffffff),
    runSeed: nonNegativeInt.max(0xffffffff),
    stats,
    elapsedSeconds: nonNegative,
    meta,
  })
  .superRefine((s, ctx) => {
    if (new Set(s.knownRecipes).size !== s.knownRecipes.length) {
      ctx.addIssue({ code: 'custom', path: ['knownRecipes'], message: 'receita repetida' });
    }
    for (const [key, category] of [
      ['menu', 'dish'],
      ['drinkMenu', 'drink'],
    ] as const) {
      const onMenu = s[key].filter((e) => e !== null).map((e) => e.recipeId);
      if (
        onMenu.some((id) => !s.knownRecipes.includes(id) || RECIPES[id].category !== category) ||
        new Set(onMenu).size !== onMenu.length
      ) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'receita desconhecida, repetida ou da seção errada' });
      }
    }
  });

export const saveFileSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  savedAt: nonNegative,
  state: gameState,
});

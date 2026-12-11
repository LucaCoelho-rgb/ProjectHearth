/**
 * Seletores: visões derivadas do estado prontas para a UI exibir.
 * Toda conta (custo, se dá para comprar, ocupação do estoque) fica aqui, não nos componentes.
 */
import { AREA_IDS, type AreaId } from '../data/areas';
import type { ItemId } from '../data/items';
import type { RarityId } from '../data/rarities';
import type { RecipeId } from '../data/recipes';
import { getGeneratorCost } from './generators';
import type { ClockConfig } from './clock';
import { countItem, countUsedSlots, type Inventory } from './inventory';
import { dishRarities, maxCookTimes } from './kitchen';
import { classWeights, heroStats, menuTags, recruitFee, type Hero } from './heroes';
import type { HeroStats } from '../data/heroes';
import { dishPrice, entryChance } from './tavern';
import { damageRange, effectiveStats, reviveCost, type Combatant, type CombatLogEntry } from './combat';
import { UPGRADE_IDS, type UpgradeId } from '../data/upgrades';
import { damagePenalty, repairAmount, repairCost, tavernDamageFactor, upgradeCost } from './upgrades';
import type { SimulationConfig } from './loop';
import {
  GENERATOR_IDS,
  type GameSnapshot,
  type GeneratorId,
  type PhaseId,
  type ResourceId,
} from './state';

export interface GeneratorView {
  id: GeneratorId;
  name: string;
  owned: number;
  /** Custo da próxima unidade. */
  nextCost: number;
  costResource: ResourceId;
  /** Há recurso suficiente para comprar a próxima unidade. */
  affordable: boolean;
  /** O gerador está trabalhando agora (fase certa e jogo não pausado). */
  active: boolean;
  /** Nomes dos itens que ele traz na área padrão ("Enviar todos para…"). */
  outputNames: string[];
  /** Segundos até a próxima entrega (menor temporizador), arredondados para cima; null sem unidades. */
  nextDeliveryIn: number | null;
  /** Cada unidade contratada, com a área onde trabalha. */
  units: CollectorUnitView[];
}

export interface CollectorUnitView {
  index: number;
  areaId: AreaId;
  areaName: string;
  /** Nomes dos itens que essa unidade traz na área dela. */
  outputNames: string[];
  /** Segundos até a entrega dessa unidade (arredondados para cima). */
  nextDeliveryIn: number;
}

export interface CollectionAreasView {
  areas: { id: AreaId; name: string }[];
  /** Área do "Enviar todos para…" (novas unidades começam nela). */
  defaultArea: AreaId;
}

export function selectCollectionAreas(state: GameSnapshot, config: SimulationConfig): CollectionAreasView {
  return {
    areas: AREA_IDS.map((id) => ({ id, name: config.areas[id].name })),
    defaultArea: state.collectionArea,
  };
}

export interface ClockView {
  phase: PhaseId;
  /** Segundos restantes inteiros, arredondados para cima (30 → 1). */
  secondsRemaining: number;
  /** Fração já decorrida da fase atual, de 0 a 1. */
  progress: number;
  dayNumber: number;
  isPaused: boolean;
  /** Pular para a Noite está disponível. */
  canSkipToNight: boolean;
  /** Pular para o Dia está disponível: é noite e a onda toda foi derrotada. */
  canSkipToDay: boolean;
}

export interface SlotView {
  index: number;
  itemId: ItemId;
  name: string;
  rarity: RarityId;
  rarityName: string;
  quantity: number;
  /** Nomes de exibição das tags (ex.: "Terroso"). */
  tags: string[];
}

export interface InventoryView {
  /** Um item por slot; `null` = slot vazio. */
  slots: (SlotView | null)[];
  used: number;
  capacity: number;
  maxStack: number;
  itemsLost: number;
}

export function selectGenerators(state: GameSnapshot, config: SimulationConfig): GeneratorView[] {
  return GENERATOR_IDS.map((id) => {
    const cfg = config.generators[id];
    const gen = state.generators[id];
    const nextCost = getGeneratorCost(cfg, gen.owned);
    const minTimer = gen.timers.length > 0 ? Math.min(...gen.timers) : null;
    return {
      id,
      name: cfg.name,
      owned: gen.owned,
      nextCost,
      costResource: cfg.costResource,
      affordable: state.resources[cfg.costResource] >= nextCost,
      active: !state.isPaused && cfg.activePhases.includes(state.clock.phase),
      outputNames: config.areas[state.collectionArea].outputs[id].map((item) => config.items[item].name),
      nextDeliveryIn: minTimer === null ? null : Math.max(0, Math.ceil(minTimer - 1e-9)),
      units: gen.timers.map((t, index) => {
        const area = config.areas[gen.areas[index]!];
        return {
          index,
          areaId: area.id,
          areaName: area.name,
          outputNames: area.outputs[id].map((item) => config.items[item].name),
          nextDeliveryIn: Math.max(0, Math.ceil(t - 1e-9)),
        };
      }),
    };
  });
}

export function selectClock(state: GameSnapshot, config: ClockConfig): ClockView {
  const { phase, phaseRemaining, dayNumber } = state.clock;
  const duration = config.phases[phase].durationSeconds;
  const progress = duration > 0 ? 1 - phaseRemaining / duration : 1;
  return {
    phase,
    secondsRemaining: Math.max(0, Math.ceil(phaseRemaining - 1e-9)),
    progress: Math.min(1, Math.max(0, progress)),
    dayNumber,
    isPaused: state.isPaused,
    canSkipToNight: phase === 'day',
    canSkipToDay: phase === 'night' && waveCleared(state),
  };
}

function waveCleared(state: GameSnapshot): boolean {
  const combat = state.defense.combat;
  return combat !== null && combat.enemies.length === 0 && combat.pending.length === 0;
}

export function selectInventory(state: GameSnapshot, config: SimulationConfig): InventoryView {
  return {
    slots: state.inventory.map((slot, index) => {
      if (!slot) return null;
      const item = config.items[slot.itemId];
      return {
        index,
        itemId: slot.itemId,
        name: item.name,
        rarity: slot.rarity,
        rarityName: config.rarities[slot.rarity].name,
        quantity: slot.quantity,
        tags: item.tags.map((t) => config.tags[t].name),
      };
    }),
    used: countUsedSlots(state.inventory),
    capacity: config.inventory.slotCount,
    maxStack: config.inventory.maxStack,
    itemsLost: state.stats.itemsLost,
  };
}

export interface RequirementView {
  itemId: ItemId;
  name: string;
  quantity: number;
  /** Raridades aceitas, por nome. */
  rarityNames: string[];
  /** Maior quantidade disponível numa única raridade aceita. */
  have: number;
}

export interface CookOptionView {
  rarity: RarityId;
  rarityName: string;
  requirements: RequirementView[];
  canCook: boolean;
  /** Motivo de não poder cozinhar. */
  blocker: 'missing-ingredients' | 'queue-full' | null;
  /** Lotes que dá para pedir agora (ex.: [1, 5, 10]); só os que cabem nos ingredientes e na fila. */
  batches: number[];
  /** Faixa de tempo de preparo de 1 prato, em segundos (já com o multiplicador da cozinha). */
  cookSeconds: { min: number; max: number };
  /** Unidades desse prato (nessa raridade) no estoque. */
  inStock: number;
}

export interface RecipeView {
  recipeId: RecipeId;
  name: string;
  /** Nomes de exibição das tags (ex.: "Terroso"). */
  tags: string[];
  options: CookOptionView[];
}

export function selectKitchen(state: GameSnapshot, config: SimulationConfig): RecipeView[] {
  return state.knownRecipes.map((recipeId) => {
    const recipe = config.recipes[recipeId];
    return {
      recipeId,
      name: recipe.name,
      tags: config.items[recipe.dishId].tags.map((t) => config.tags[t].name),
      options: dishRarities(recipe).map((rarity) => {
        const queueSpace = config.cooking.queueLimit - state.kitchen.queue.length;
        const sizes = [1, ...config.cooking.batchSizes];
        const possible = maxCookTimes(state.inventory as Inventory, recipe, rarity, config.rarities, Math.max(...sizes));
        const batches = sizes.filter((n) => n <= possible && n <= queueSpace);
        const range = config.cooking.secondsByRarity[rarity];
        const m = state.kitchen.timeMultiplier;
        return {
          rarity,
          rarityName: config.rarities[rarity].name,
          requirements: recipe.requirements.map((req, index) => {
            const accepted =
              recipe.rarity.kind === 'fromRequirement' && recipe.rarity.index === index
                ? [rarity]
                : [...req.rarities];
            return {
              itemId: req.itemId,
              name: config.items[req.itemId].name,
              quantity: req.quantity,
              rarityNames: accepted.map((r) => config.rarities[r].name),
              have: Math.max(0, ...accepted.map((r) => countItem(state.inventory, req.itemId, r))),
            };
          }),
          canCook: batches.length > 0,
          blocker: batches.length > 0 ? null : possible === 0 ? 'missing-ingredients' : 'queue-full',
          batches,
          cookSeconds: { min: range.min * m, max: range.max * m },
          inStock: countItem(state.inventory, recipe.dishId, rarity),
        };
      }),
    };
  });
}

export interface MenuSlotView {
  index: number;
  recipeId: RecipeId | null;
  name: string | null;
  priceFactor: number;
  /** Chance de um cliente entrar por este prato (0–1). */
  entryChance: number;
  /** Preço cobrado em cada raridade do prato. */
  prices: { rarity: RarityId; rarityName: string; price: number }[];
  /** Unidades prontas no estoque (todas as raridades). */
  inStock: number;
}

export interface MenuView {
  slots: MenuSlotView[];
  /** Receitas conhecidas que podem entrar em cada slot (as que não estão em outro slot). */
  /** Receitas conhecidas com quantos pratos prontos há; só as com estoque podem entrar num slot novo. */
  choices: { recipeId: RecipeId; name: string; inStock: number }[];
  priceFactor: { min: number; max: number; step: number };
}

export function selectMenu(state: GameSnapshot, config: SimulationConfig): MenuView {
  return {
    slots: state.menu.map((entry, index) => {
      if (!entry) {
        return { index, recipeId: null, name: null, priceFactor: 1, entryChance: 0, prices: [], inStock: 0 };
      }
      const recipe = config.recipes[entry.recipeId];
      return {
        index,
        recipeId: entry.recipeId,
        name: recipe.name,
        priceFactor: entry.priceFactor,
        entryChance: entryChance(entry.priceFactor, config.customers),
        prices: dishRarities(recipe).map((rarity) => ({
          rarity,
          rarityName: config.rarities[rarity].name,
          price: dishPrice(recipe, rarity, entry.priceFactor),
        })),
        inStock: countItem(state.inventory, recipe.dishId),
      };
    }),
    choices: state.knownRecipes.map((recipeId) => ({
      recipeId,
      name: config.recipes[recipeId].name,
      inStock: countItem(state.inventory, config.recipes[recipeId].dishId),
    })),
    priceFactor: {
      min: config.menu.priceFactor.min,
      max: config.menu.priceFactor.max,
      step: config.menu.priceFactor.step,
    },
  };
}

export interface TavernView {
  /** Segundos até o próximo cliente passar (arredondado para cima); null à noite. */
  nextCustomerIn: number | null;
  diners: { name: string; rarityName: string; price: number; secondsLeft: number }[];
  customersPassed: number;
  customersServed: number;
  goldEarned: number;
  /** Há algum prato do cardápio com estoque. */
  menuHasStock: boolean;
}

export function selectTavern(state: GameSnapshot, config: SimulationConfig): TavernView {
  return {
    nextCustomerIn:
      state.clock.phase === 'day' ? Math.max(0, Math.ceil(state.tavern.nextCustomerIn - 1e-9)) : null,
    diners: state.tavern.diners.map((d) => ({
      name: config.items[d.dishId].name,
      rarityName: config.rarities[d.rarity].name,
      price: d.price,
      secondsLeft: Math.max(0, Math.ceil(d.remaining - 1e-9)),
    })),
    customersPassed: state.stats.customersPassed,
    customersServed: state.stats.customersServed,
    goldEarned: state.stats.goldEarned,
    menuHasStock: state.menu.some(
      (e) => e !== null && countItem(state.inventory, config.recipes[e.recipeId].dishId) > 0,
    ),
  };
}

export interface CookOrderView {
  index: number;
  recipeId: RecipeId;
  name: string;
  rarity: RarityId;
  rarityName: string;
  /** O primeiro da fila é o que está no fogo. */
  cooking: boolean;
  /** Pronto, mas sem espaço no estoque. */
  waitingSpace: boolean;
  /** Segundos restantes (arredondados para cima). */
  secondsLeft: number;
}

export interface KitchenQueueView {
  orders: CookOrderView[];
  limit: number;
  /** Segundos até a fila toda terminar. */
  totalSecondsLeft: number;
}

export function selectKitchenQueue(state: GameSnapshot, config: SimulationConfig): KitchenQueueView {
  const orders = state.kitchen.queue.map((o, index) => ({
    index,
    recipeId: o.recipeId,
    name: config.recipes[o.recipeId].name,
    rarity: o.rarity,
    rarityName: config.rarities[o.rarity].name,
    cooking: index === 0,
    waitingSpace: index === 0 && o.remaining <= 1e-9,
    secondsLeft: Math.max(0, Math.ceil(o.remaining - 1e-9)),
  }));
  return {
    orders,
    limit: config.cooking.queueLimit,
    totalSecondsLeft: Math.ceil(state.kitchen.queue.reduce((n, o) => n + o.remaining, 0) - 1e-9),
  };
}

export interface HeroCardView {
  id: number;
  classId: Hero['classId'];
  name: string;
  className: string;
  roleText: string;
  rarity: RarityId;
  rarityName: string;
  /** Tags que a classe gosta, por nome. */
  likes: string[];
  /** Stats finais (base + modificadores). */
  stats: HeroStats;
  /** Faixa de dano de um golpe normal (ATQ ±15%), arredondada. */
  attackRange: { min: number; max: number };
}

export interface TeamHeroView extends HeroCardView {
  hungry: boolean;
  /** Recém-recrutado: a 1ª noite já está paga pela refeição da visita. */
  mealCredit: boolean;
  goldUpkeep: number;
  /** Caiu em combate: precisa ser revivido. */
  dead: boolean;
  reviveCost: number;
  /** Dá para reviver agora (de Dia e com ouro). */
  canRevive: boolean;
}

export interface VisitorView extends HeroCardView {
  status: 'waiting' | 'eating' | 'ready';
  /** Segundos de espera ou refeição restantes (null quando pronto). */
  secondsLeft: number | null;
  dishName: string | null;
  fee: number;
  canRecruit: boolean;
  blocker: 'team-full' | 'gold' | null;
}

export interface HeroesView {
  team: TeamHeroView[];
  teamLimit: number;
  visitors: VisitorView[];
  /** Segundos até a próxima chance de herói; null à noite. */
  nextHeroIn: number | null;
  /** Chance de cada classe se um herói aparecer agora (guiada pelas tags do cardápio). */
  classOdds: { className: string; chance: number }[];
  /** Upkeep da próxima noite: pratos e ouro necessários. */
  upkeep: { dishes: number; gold: number };
}

function heroCard(hero: Hero, config: SimulationConfig): HeroCardView {
  const cls = config.classes[hero.classId];
  const stats = heroStats(hero, config);
  return {
    id: hero.id,
    classId: hero.classId,
    name: hero.name,
    className: cls.names[hero.gender],
    roleText: cls.roleText,
    rarity: hero.rarity,
    rarityName: config.rarities[hero.rarity].name,
    likes: cls.likes.map((t) => config.tags[t].name),
    stats,
    attackRange: damageRange(stats.attack, config.combat.variance),
  };
}

export function selectHeroes(state: GameSnapshot, config: SimulationConfig): HeroesView {
  const { team, visitors } = state.heroes;
  const full = team.length >= config.heroes.teamLimit;
  const weights = classWeights(menuTags(state.inventory, state.menu, config), config);
  const total = weights.reduce((n, w) => n + w.weight, 0);
  return {
    team: team.map((h) => {
      const cost = reviveCost(h.rarity, config);
      return {
        ...heroCard(h, config),
        hungry: h.hungry,
        mealCredit: h.mealCredit,
        goldUpkeep: config.heroRarities[h.rarity].goldUpkeep,
        dead: h.dead,
        reviveCost: cost,
        canRevive: h.dead && state.clock.phase === 'day' && state.resources.gold >= cost,
      };
    }),
    teamLimit: config.heroes.teamLimit,
    visitors: visitors.map((v) => {
      const fee = recruitFee(v.hero, config);
      const blocker = full ? 'team-full' : state.resources.gold < fee ? 'gold' : null;
      return {
        ...heroCard(v.hero, config),
        status: v.status,
        secondsLeft: v.status === 'ready' ? null : Math.max(0, Math.ceil(v.timeLeft - 1e-9)),
        dishName: v.dishId ? config.items[v.dishId].name : null,
        fee,
        canRecruit: v.status === 'ready' && blocker === null,
        blocker: v.status === 'ready' ? blocker : null,
      };
    }),
    nextHeroIn: state.clock.phase === 'day' ? Math.max(0, Math.ceil(state.heroes.nextHeroIn - 1e-9)) : null,
    classOdds: weights.map((w) => ({
      className: config.classes[w.value].names.m,
      chance: total > 0 ? w.weight / total : 0,
    })),
    upkeep: {
      // Recém-recrutados já têm a 1ª noite paga pela refeição da visita.
      dishes: team.filter((h) => !h.dead && !h.mealCredit).length,
      gold: team.reduce((n, h) => n + (h.dead || h.mealCredit ? 0 : config.heroRarities[h.rarity].goldUpkeep), 0),
    },
  };
}

export interface CombatantView {
  uid: number;
  side: 'hero' | 'enemy';
  name: string;
  /** Classe do herói ou nome do inimigo. */
  kind: string;
  rarity: RarityId;
  rarityName: string;
  hp: number;
  maxHp: number;
  shield: number;
  /** Barra de ação de 0 a 1. */
  bar: number;
  alive: boolean;
  /** Forma do Druída ("Urso"/"Tigre"). */
  form: string | null;
  attack: number;
  /** Faixa de dano de um golpe normal (ATQ ±15%), arredondada. */
  attackRange: { min: number; max: number };
  defense: number;
  /** Habilidade especial e carga (null quando não usa carga). `id` = id da habilidade nos dados. */
  special: { id: string; name: string; charge: number; every: number } | null;
  /** Classe do herói ou id do inimigo (para ícones). */
  typeId: string;
  /** Forma do Druída por id ("urso"/"tigre"). */
  formId: 'urso' | 'tigre' | null;
  /** Segundos restantes de Regeneração (null sem efeito). */
  regenSeconds: number | null;
  /** Segundos restantes de sangramento (null sem efeito). */
  bleedSeconds: number | null;
}

export interface WaveGroupView {
  enemyId: string;
  name: string;
  rarity: RarityId;
  rarityName: string;
  count: number;
  boss: boolean;
}

export interface NightReportView {
  night: number;
  won: boolean;
  kills: number;
  gold: number;
  drops: number;
  tavernDamage: number;
  fallen: string[];
  unlocked: string[];
}

export interface RepairOptionView {
  /** Fração do HP máximo (1 = tudo). */
  fraction: number;
  amount: number;
  cost: number;
  canRepair: boolean;
  blocker: 'night' | 'gold' | 'full' | null;
}

export interface DefenseView {
  tavernHp: number;
  tavernMaxHp: number;
  /** Botões de reparo. */
  repair: RepairOptionView[];
  /** Queda atual de vendas e chance de herói por dano (0 a 1). */
  penalty: number;
  /** Fração do dano que o Reforço barra (0 a 1). */
  damageReduction: number;
  nightsSurvived: number;
  defeated: boolean;
  /** Número da próxima noite (ou da atual, durante o combate). */
  night: number;
  /** Quem vem na próxima noite, agrupado. */
  nextWave: WaveGroupView[];
  /** Próxima receita liberada por noites sobrevividas. */
  nextUnlock: { night: number; recipeName: string } | null;
  combat: {
    night: number;
    heroes: CombatantView[];
    enemies: CombatantView[];
    /** Inimigos que ainda vão entrar. */
    incoming: number;
    kills: number;
    gold: number;
    /** Todos os inimigos derrotados. */
    won: boolean;
    log: string[];
  } | null;
  lastReport: NightReportView | null;
}

function combatantView(u: Combatant, config: SimulationConfig, team: readonly Hero[] = []): CombatantView {
  let special: CombatantView['special'] = null;
  let kind = '';
  if (u.side === 'hero' && u.classId) {
    const cls = config.classes[u.classId];
    kind = cls.names[team.find((h) => h.id === u.heroId)?.gender ?? 'm'];
    const sp = cls.special;
    const tiger = sp.id === 'forma' && u.form === 'tigre';
    const name = sp.id === 'forma' ? (tiger ? sp.tiger.name : sp.bear.name) : sp.name;
    const id = sp.id === 'forma' ? (tiger ? 'garras' : 'regeneracao') : sp.id;
    special = { id, name, charge: Math.min(u.charge, sp.every), every: sp.every };
  } else if (u.enemyId) {
    const def = config.enemies[u.enemyId];
    kind = def.name;
    if (def.special) special = { id: def.special.id, name: def.special.name, charge: Math.min(u.charge, def.special.every), every: def.special.every };
  }
  const eff = effectiveStats(u, config);
  return {
    uid: u.uid,
    side: u.side,
    name: u.name,
    kind,
    rarity: u.rarity,
    rarityName: config.rarities[u.rarity].name,
    hp: Math.ceil(u.hp - 1e-9),
    maxHp: u.maxHp,
    shield: Math.round(u.shield),
    bar: u.bar,
    alive: u.hp > 0,
    form: u.form === 'urso' ? 'Urso' : u.form === 'tigre' ? 'Tigre' : null,
    attack: Math.round(eff.attack),
    attackRange: damageRange(eff.attack, config.combat.variance),
    defense: Math.round(eff.defense),
    special,
    typeId: u.classId ?? u.enemyId ?? '',
    formId: u.form === 'urso' || u.form === 'tigre' ? u.form : null,
    regenSeconds: u.regen && u.regen.left > 0 ? Math.ceil(u.regen.left - 1e-9) : null,
    bleedSeconds: u.bleed && u.bleed.left > 0 ? Math.ceil(u.bleed.left - 1e-9) : null,
  };
}

/** Linha do registro de combate em português. */
export function formatCombatLog(e: CombatLogEntry): string {
  const n = e.amount ?? 0;
  switch (e.kind) {
    case 'hit':
      return `${e.actor} acerta ${e.target} (${n})`;
    case 'special':
      return `${e.actor} usa ${e.ability} em ${e.target} (${n})`;
    case 'down':
      return `${e.actor} caiu`;
    case 'heal':
      return `${e.actor} usa ${e.ability}: ${e.target} +${n} HP`;
    case 'revive':
      return `${e.actor} usa ${e.ability}: ${e.target} volta com ${n} HP`;
    case 'shield':
      return `${e.actor} usa ${e.ability}: escudo de ${n} na equipe`;
    case 'summon':
      return `${e.actor} usa ${e.ability}: surge um ${e.target}`;
    case 'form':
      return `${e.actor} vira ${e.ability}`;
    case 'tavern':
      return e.ability ? `${e.actor} usa ${e.ability} na taverna (${n})` : `${e.actor} ataca a taverna (${n})`;
    case 'regen':
      return `${e.actor} usa ${e.ability}: +${n} HP em 10s`;
    case 'bleed-down':
      return `${e.actor} sangrou até cair`;
  }
}

export function selectDefense(state: GameSnapshot, config: SimulationConfig): DefenseView {
  const d = state.defense;
  const groups: WaveGroupView[] = [];
  for (const w of d.nextWave) {
    const def = config.enemies[w.enemyId];
    const g = groups.find((x) => x.name === def.name && x.rarity === w.rarity);
    if (g) g.count += 1;
    else groups.push({ enemyId: w.enemyId, name: def.name, rarity: w.rarity, rarityName: config.rarities[w.rarity].name, count: 1, boss: def.boss });
  }
  const unlock = config.combat.recipeUnlocks.find(
    (u) => u.night > d.nightsSurvived && !state.knownRecipes.includes(u.recipeId),
  );
  const c = d.combat;
  const r = d.lastReport;
  const isDay = state.clock.phase === 'day';
  return {
    tavernHp: Math.ceil(d.tavernHp - 1e-9),
    tavernMaxHp: d.tavernMaxHp,
    repair: config.tavern.repair.steps.map((fraction) => {
      const amount = repairAmount(d, fraction);
      const cost = repairCost(d, amount, config.tavern);
      const blocker = !(amount > 1e-9) ? 'full' : !isDay ? 'night' : state.resources.gold < cost ? 'gold' : null;
      return { fraction, amount: Math.ceil(amount - 1e-9), cost, canRepair: blocker === null, blocker };
    }),
    penalty: 1 - damagePenalty(d, config.tavern),
    damageReduction: 1 - tavernDamageFactor(state.upgrades, config),
    nightsSurvived: d.nightsSurvived,
    defeated: d.defeated,
    night: state.clock.dayNumber,
    nextWave: groups,
    nextUnlock: unlock ? { night: unlock.night, recipeName: config.recipes[unlock.recipeId].name } : null,
    combat: c
      ? {
          night: c.night,
          heroes: c.heroes.map((u) => combatantView(u, config, state.heroes.team)),
          enemies: c.enemies.map((u) => combatantView(u, config)),
          incoming: c.pending.length,
          kills: c.kills,
          gold: c.gold,
          won: c.enemies.length === 0 && c.pending.length === 0,
          log: c.log.map(formatCombatLog),
        }
      : null,
    lastReport: r
      ? {
          night: r.night,
          won: r.won,
          kills: r.kills,
          gold: r.gold,
          drops: r.drops,
          tavernDamage: Math.round(r.tavernDamage),
          fallen: [...r.fallen],
          unlocked: r.unlocked.map((id) => config.recipes[id].name),
        }
      : null,
  };
}

export interface UpgradeView {
  id: UpgradeId;
  name: string;
  text: string;
  level: number;
  maxLevel: number;
  /** Custo do próximo nível (null no máximo). */
  cost: number | null;
  canBuy: boolean;
  blocker: 'max' | 'night' | 'gold' | null;
}

export function selectUpgrades(state: GameSnapshot, config: SimulationConfig): UpgradeView[] {
  return UPGRADE_IDS.map((id) => {
    const def = config.upgrades[id];
    const level = state.upgrades[id];
    const cost = upgradeCost(def, level, config.tavern);
    const blocker =
      cost === null ? 'max' : state.clock.phase !== 'day' ? 'night' : state.resources.gold < cost ? 'gold' : null;
    return { id, name: def.name, text: def.text, level, maxLevel: def.maxLevel, cost, canBuy: blocker === null, blocker };
  });
}

export interface RunSummaryView {
  nightsSurvived: number;
  enemiesDefeated: number;
  /** Todo o ouro recebido na partida. */
  totalGold: number;
  customersServed: number;
  heroesRecruited: number;
  score: number;
}

/** Resumo da partida e pontuação = noites × 100 + inimigos × 10 + ouro total ÷ 10. */
export function selectRunSummary(state: GameSnapshot): RunSummaryView {
  const nights = state.defense.nightsSurvived;
  const { enemiesDefeated, totalGold, customersServed, heroesRecruited } = state.stats;
  return {
    nightsSurvived: nights,
    enemiesDefeated,
    totalGold,
    customersServed,
    heroesRecruited,
    score: nights * 100 + enemiesDefeated * 10 + Math.floor(totalGold / 10),
  };
}

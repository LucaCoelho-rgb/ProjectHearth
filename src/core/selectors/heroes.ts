/** Seletores do Balcão: equipe, visitantes, chances de classe e upkeep. */
import type { HeroClassId, HeroStats } from '../../data/heroes';
import type { RecipeId } from '../../data/recipes';
import type { RarityId } from '../../data/rarities';
import { canTank, damageRange, reviveCost } from '../combat';
import { classWeights, heroStats, menuTags, potentialScore, recruitFee, xpToNext, type Hero } from '../heroes';
import type { SimulationConfig } from '../loop';
import { attendants, servingTickets } from '../service';
import type { GameSnapshot } from '../state';
import { talentPointsFree } from '../talents';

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
  /** Nota consolidada do Potencial, de 0 a 100 (50 = neutro). */
  potentialScore: number;
  /** Nível na run, XP no nível atual e XP para o próximo. */
  level: number;
  xp: number;
  xpToNext: number;
}

export interface TeamHeroView extends HeroCardView {
  /** Pontos de talento livres. */
  talentPoints: number;
  /** Itens equipados (0–3). */
  equippedCount: number;
  /** O que impede a dispensa: é Noite, ou o estoque não tem espaço para os itens equipados. */
  dismissBlocker: 'night' | 'space' | null;
  hungry: boolean;
  /** Recém-recrutado: a 1ª noite já está paga pela refeição da visita. */
  mealCredit: boolean;
  goldUpkeep: number;
  /** Caiu em combate: precisa ser revivido. */
  dead: boolean;
  reviveCost: number;
  /** Dá para reviver agora (de Dia e com ouro). */
  canRevive: boolean;
  /** Dá para subir/descer o herói na ordem agora (só de Dia). */
  canMoveUp: boolean;
  canMoveDown: boolean;
  /** É o tank principal da próxima noite (1º Paladino ou Druida de pé na ordem). */
  isMainTank: boolean;
}

export interface VisitorView extends HeroCardView {
  status: 'waiting' | 'ordered' | 'eating' | 'ready';
  /** Esperando atendimento sem atendente livre (na fila). */
  queued: boolean;
  /** Segundos de espera, atendimento ou refeição restantes (null quando pronto). */
  secondsLeft: number | null;
  dishName: string | null;
  /** Chegou tarde e passa a noite na taverna (só pode ser recrutado amanhã, depois de comer). */
  overnight: boolean;
  /** Pratos com alguma tag que a classe gosta: se a receita é conhecida e se está no cardápio. */
  likedDishes: LikedDishView[];
  fee: number;
  canRecruit: boolean;
  blocker: 'team-full' | 'gold' | null;
}

export interface LikedDishView {
  name: string;
  known: boolean;
  onMenu: boolean;
}

export interface HeroesView {
  isDay: boolean;
  team: TeamHeroView[];
  teamLimit: number;
  /** Quanto a fome tira do ataque final (−0,5 = metade). */
  hungryAttackPercent: number;
  visitors: VisitorView[];
  /** Segundos até a próxima chance de herói; null à noite. */
  nextHeroIn: number | null;
  /** Chance de cada classe se um herói aparecer agora (guiada pelas tags do cardápio). */
  classOdds: { className: string; chance: number; likedDishes: LikedDishView[] }[];
  /** Upkeep da próxima noite: pratos e ouro necessários. */
  upkeep: { dishes: number; gold: number };
}

/** Pratos (não bebidas) com alguma tag que a classe gosta. */
function likedDishes(classId: HeroClassId, state: GameSnapshot, config: SimulationConfig): LikedDishView[] {
  const likes = config.classes[classId].likes;
  const onMenu = new Set(state.menu.flatMap((e) => (e ? [e.recipeId] : [])));
  return (Object.keys(config.recipes) as RecipeId[])
    .filter((id) => config.recipes[id].category === 'dish')
    .filter((id) => config.items[config.recipes[id].dishId].tags.some((t) => likes.includes(t)))
    .map((id) => ({ name: config.recipes[id].name, known: state.knownRecipes.includes(id), onMenu: onMenu.has(id) }));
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
    potentialScore: Math.round(potentialScore(hero.potential, config.statRules, config.potential) * 100),
    level: hero.level,
    xp: Math.floor(hero.xp),
    xpToNext: xpToNext(hero.level, config.leveling),
  };
}

export function selectHeroes(state: GameSnapshot, config: SimulationConfig): HeroesView {
  const { team, visitors } = state.heroes;
  const full = team.length >= config.heroes.teamLimit;
  const day = state.clock.phase === 'day';
  const weights = classWeights(menuTags(state.inventory, state.menu, config), config);
  const total = weights.reduce((n, w) => n + w.weight, 0);
  const serving = servingTickets(state.tavern, state.heroes, attendants(state.staff, config.staff));
  const tankId = team.find((h) => !h.dead && canTank(h, config))?.id ?? null;
  const freeSlots = state.inventory.filter((slot) => slot === null).length;
  return {
    team: team.map((h, i) => {
      const cost = reviveCost(h.rarity, config);
      const equippedCount = Object.values(h.equipment).filter((item) => item !== null).length;
      return {
        ...heroCard(h, config),
        talentPoints: talentPointsFree(h, config.talents),
        equippedCount,
        dismissBlocker: !day ? 'night' : equippedCount > freeSlots ? 'space' : null,
        hungry: h.hungry,
        mealCredit: h.mealCredit,
        goldUpkeep: config.heroRarities[h.rarity].goldUpkeep,
        dead: h.dead,
        reviveCost: cost,
        canRevive: h.dead && day && state.resources.gold >= cost,
        canMoveUp: day && i > 0,
        canMoveDown: day && i < team.length - 1,
        isMainTank: h.id === tankId,
      };
    }),
    isDay: day,
    teamLimit: config.heroes.teamLimit,
    hungryAttackPercent: config.heroes.hungryAttackPercent,
    visitors: visitors.map((v) => {
      const fee = recruitFee(v.hero, config);
      const blocker = full ? 'team-full' : state.resources.gold < fee ? 'gold' : null;
      return {
        ...heroCard(v.hero, config),
        status: v.status,
        queued: v.status === 'ordered' && !serving.has(v.ticket),
        secondsLeft: v.status === 'ready' ? null : Math.max(0, Math.ceil(v.timeLeft - 1e-9)),
        dishName: v.dishId ? config.items[v.dishId].name : null,
        overnight: v.overnight,
        likedDishes: likedDishes(v.hero.classId, state, config),
        fee,
        canRecruit: v.status === 'ready' && day && blocker === null,
        blocker: v.status === 'ready' ? blocker : null,
      };
    }),
    nextHeroIn: state.clock.phase === 'day' ? Math.max(0, Math.ceil(state.heroes.nextHeroIn - 1e-9)) : null,
    classOdds: weights.map((w) => ({
      className: config.classes[w.value].names.m,
      chance: total > 0 ? w.weight / total : 0,
      likedDishes: likedDishes(w.value, state, config),
    })),
    upkeep: {
      // Recém-recrutados já têm a 1ª noite paga pela refeição da visita.
      dishes: team.filter((h) => !h.dead && !h.mealCredit).length,
      gold: team.reduce((n, h) => n + (h.dead || h.mealCredit ? 0 : config.heroRarities[h.rarity].goldUpkeep), 0),
    },
  };
}

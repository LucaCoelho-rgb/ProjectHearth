/**
 * Configuração completa da simulação, montada a partir dos catálogos e do balanceamento.
 * É o único lugar que junta tudo; o core recebe isso como parâmetro.
 */
import type { SimulationConfig } from '../core/loop';
import { AREAS } from './areas';
import {
  CLOCK,
  COLLECTION,
  COMBAT,
  COOKING,
  CUSTOMERS,
  REPUTATION,
  GENERATORS,
  HEROES,
  INVENTORY,
  LEVELING,
  MENU,
  POTENTIAL,
  PRESTIGE,
  SCORE,
  SCARCITY,
  STAFF,
  TAVERN,
} from './balance';
import { ENEMIES } from './enemies';
import { RELICS } from './relics';
import { HERO_CLASSES, HERO_NAMES, HERO_RARITIES, ENEMY_STAT_RULES, HERO_STAT_RULES } from './heroes';
import { ITEMS, TAGS } from './items';
import { RARITIES } from './rarities';
import { RECIPES } from './recipes';
import { TALENTS, TALENT_PATHS, TALENT_RULES } from './talents';
import { UPGRADES } from './upgrades';
import { GEAR, GEAR_PROPERTIES, GEAR_RULES } from './equipment';

export const SIMULATION: SimulationConfig = {
  clock: CLOCK,
  generators: GENERATORS,
  collection: COLLECTION,
  areas: AREAS,
  inventory: INVENTORY,
  items: ITEMS,
  tags: TAGS,
  rarities: RARITIES,
  recipes: RECIPES,
  menu: MENU,
  customers: CUSTOMERS,
  reputation: REPUTATION,
  cooking: COOKING,
  scarcity: SCARCITY,
  classes: HERO_CLASSES,
  heroRarities: HERO_RARITIES,
  statRules: HERO_STAT_RULES,
  enemyStatRules: ENEMY_STAT_RULES,
  heroNames: HERO_NAMES,
  heroes: HEROES,
  leveling: LEVELING,
  potential: POTENTIAL,
  talents: { list: TALENTS, paths: TALENT_PATHS, rules: TALENT_RULES },
  combat: COMBAT,
  enemies: ENEMIES,
  upgrades: UPGRADES,
  tavern: TAVERN,
  staff: STAFF,
  score: SCORE,
  prestige: PRESTIGE,
  relics: RELICS,
  gear: GEAR,
  gearRules: GEAR_RULES,
  gearProperties: GEAR_PROPERTIES,
};

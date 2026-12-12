/** Upkeep da virada para a Noite: prato + ouro por herói, ou fome. */
import { countItem, removeItem, type Inventory } from '../inventory';
import type { Hero, HeroTables } from './types';

export interface UpkeepResult {
  team: Hero[];
  inventory: Inventory;
  gold: number;
  /** Heróis que ficaram com fome. */
  hungry: number;
}

/**
 * Upkeep da virada para a Noite: cada herói de pé, na ordem da equipe, come 1 prato com uma
 * tag que gosta (raridade mais baixa primeiro) e paga o ouro da raridade. Faltando
 * prato ou ouro, passa a noite com fome. O ouro só é cobrado de quem comeu.
 * Recém-recrutado (`mealCredit`) já está pago pela refeição da visita: não come nem paga.
 */
export function applyUpkeep(
  team: readonly Hero[],
  inventory: Inventory,
  gold: number,
  tables: HeroTables,
): UpkeepResult {
  let inv = inventory;
  let g = gold;
  let hungry = 0;
  const dishes = Object.values(tables.items).filter((i) => i.kind === 'dish');
  const next = team.map((hero) => {
    if (hero.dead) return hero.hungry ? { ...hero, hungry: false } : hero;
    if (hero.mealCredit) return { ...hero, hungry: false, mealCredit: false };
    const likes = tables.classes[hero.classId].likes;
    const fee = tables.heroRarities[hero.rarity].goldUpkeep;
    const options = dishes
      .filter((d) => d.tags.some((t) => likes.includes(t)))
      .flatMap((d) => d.rarities.filter((r) => countItem(inv, d.id, r) > 0).map((r) => ({ id: d.id, r })))
      .sort((a, b) => tables.rarities[a.r].tier - tables.rarities[b.r].tier);
    const pick = options[0];
    if (!pick || g < fee) {
      hungry++;
      return { ...hero, hungry: true };
    }
    inv = removeItem(inv, pick.id, pick.r, 1)!;
    g -= fee;
    return { ...hero, hungry: false };
  });
  return { team: next, inventory: inv, gold: g, hungry };
}

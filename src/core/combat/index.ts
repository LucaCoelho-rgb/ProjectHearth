/**
 * Combate noturno (Bloco 4): auto-battler determinístico, resolvido ação a ação dentro do `step`.
 *
 * - A onda da noite é sorteada no amanhecer anterior (`nextWave`), então o jogador vê quem vem.
 * - Na virada para a Noite, a equipe viva entra com HP cheio e os inimigos chegam em sequência.
 * - Cada unidade enche a barra de ação (`actionSeconds / speed`) e ataca ao completar.
 *   A cada `every` ações sai a habilidade especial da classe (ver src/data/heroes.ts).
 * - Dano = ataque × A/(A + defesa), no mínimo 10% do ataque (`minDamageFraction`) e nunca menos que 1 (A = `armor`).
 * - Golpe inimigo em herói vaza para a taverna: dano × A/(A + defesa do herói), reduzido
 *   pelo upgrade Reforço.
 *   Sem heróis de pé, o golpe acerta a taverna em cheio. Taverna em 0 = derrota.
 * - No amanhecer: heróis caídos ficam caídos (reviver custa ouro), quem sobreviveu se recupera,
 *   e vencer a noite (todos os inimigos derrotados) dá ouro extra. Receitas novas por marco.
 */
export * from './types';
export {
  createDefense,
  enemyPotentialConfig,
  enemyRarity,
  enemyStats,
  isBossNight,
  nightScale,
  rollWave,
  spawnInterval,
  waveCleared,
} from './wave';
export { canTank, effectiveStats, mainTank, makeEnemy, mitigate } from './units';
export { elapseCombat, nextCombatEvent } from './timeline';
export { specialEvery, villainTalentsAt } from './villain';
export { damageRange, resolveCombatEvent } from './resolve';
export { critStats, dawnHits, endCombat, reviveCost, startCombat } from './lifecycle';

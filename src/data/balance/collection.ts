/** Coleta: Caçador/Coletor, filtro de ingredientes e escassez. Apenas dados. */
import type { CollectionRules, GeneratorConfigMap } from '../../core/generators';
import type { ScarcityConfig } from '../../core/scarcity';

// Tempo de coleta 5–7s → 6–8s (Luca, 2026-12-14): o estoque demorava pouco para lotar.
export const GENERATORS: GeneratorConfigMap = {
  hunter: {
    id: 'hunter',
    name: 'Caçador',
    costResource: 'gold',
    baseCost: 10,
    costMultiplier: 1.15,
    activePhases: ['day'],
    actionSeconds: { min: 6, max: 8 },
    firstAction: { itemId: 'carne', rarity: 'comum' },
  },
  gatherer: {
    id: 'gatherer',
    name: 'Coletor',
    costResource: 'gold',
    baseCost: 10,
    costMultiplier: 1.15,
    activePhases: ['day'],
    actionSeconds: { min: 6, max: 8 },
    firstAction: { itemId: 'ervas', rarity: 'comum' },
  },
};

/**
 * Coleta só de ingredientes úteis: Caçador/Coletor trazem apenas itens (e raridades) que
 * alguma receita conhecida usa. Para voltar ao sorteio livre, `false`.
 */
export const COLLECTION: CollectionRules = {
  onlyKnownRecipeIngredients: true,
};

/**
 * Escassez dos ingredientes na coleta (ver src/core/scarcity.ts): peso = (1/valor)^expoente,
 * com o valor tirado do preço dos pratos. 0 = todos iguais; 1 = moderado; 2 = forte.
 */
export const SCARCITY: ScarcityConfig = {
  exponent: 1,
};

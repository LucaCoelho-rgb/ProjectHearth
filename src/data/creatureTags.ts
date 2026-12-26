/**
 * Etiquetas de inimigos e classes de herói (Fase 3, Bloco 6, B5; Luca em 2026-12-26). As regras
 * de jogo passam a falar com etiquetas, não com nomes. Por enquanto nenhuma regra usa.
 */
export const CREATURE_TAG_IDS = ['morto_vivo', 'espirito', 'carne', 'sagrado', 'selvagem'] as const;
export type CreatureTagId = (typeof CREATURE_TAG_IDS)[number];

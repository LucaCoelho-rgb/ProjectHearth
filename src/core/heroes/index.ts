/**
 * Heróis: sorteio de quem aparece, stats com modificadores, visitas, recrutamento e upkeep.
 * Funções puras.
 *
 * Fluxo: durante o Dia aparece um herói de tempos em tempos. Ele espera um prato do
 * cardápio com uma tag que a classe gosta; se conseguir, come (e paga como um cliente)
 * e fica disponível para recrutar até a noite. Sem prato, vai embora depois de um tempo.
 * Quem chega sem tempo de ser atendido e comer antes da noite pernoita: pode comer de
 * noite, mas só pode ser recrutado no dia seguinte, depois de comer de novo.
 * As tags dos pratos prontos no cardápio aumentam a chance das classes que gostam delas.
 * Na virada para a Noite, cada herói da equipe come 1 prato com uma tag que gosta e
 * paga o ouro de manutenção da raridade; quem fica sem passa a noite com fome
 * (−50% do ataque final, aplicado no fim do cálculo de stats).
 */
export * from './types';
export * from './stats';
export * from './recruit';
export * from './upkeep';
export * from './visits';
export * from './leveling';
export * from './potential';

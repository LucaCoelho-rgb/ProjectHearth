/**
 * Ações (intenções) que a UI dispara contra o core.
 * Ações puras transformam o GameState; efeitos colaterais (save, import) ficam no engine.
 */
import type { AreaId } from '../../data/areas';
import type { GearId, GearSlotId } from '../../data/equipment';
import type { HeroClassId, HeroStatId } from '../../data/heroes';
import type { RarityId } from '../../data/rarities';
import type { RecipeId } from '../../data/recipes';
import type { RelicId } from '../../data/relics';
import type { UpgradeId } from '../../data/upgrades';
import type { KitchenQueueId } from '../kitchen';
import type { SimulationConfig } from '../loop';
import type { GameState, GeneratorId } from '../state';

/** Ações puras sobre o estado. */
export type GameAction =
  | { type: 'buyGenerator'; generatorId: GeneratorId }
  /** Muda a área de uma unidade de coleta. */
  | { type: 'setCollectorArea'; generatorId: GeneratorId; index: number; areaId: AreaId }
  /** "Enviar todos para…": muda a área de todas as unidades e das próximas contratadas. */
  | { type: 'setAllCollectorsArea'; areaId: AreaId }
  | { type: 'setPaused'; paused: boolean }
  | { type: 'skipToNight' }
  /** Pula para o amanhecer; só à Noite e com a onda toda derrotada. */
  | { type: 'skipToDay' }
  /** Descarta `quantity` unidades do slot; sem `quantity`, a pilha inteira. */
  | { type: 'discardSlot'; slotIndex: number; quantity?: number | undefined }
  /** Pede `times` pratos (padrão 1): consome os ingredientes agora e põe na fila da cozinha. */
  | { type: 'cook'; recipeId: RecipeId; rarity: RarityId; times?: number | undefined }
  /** Cancela o pedido na posição `index` da fila e devolve os ingredientes. */
  | { type: 'cancelCook'; index: number; queue?: KitchenQueueId | undefined }
  /** Contrata um Garçom (+1 atendente). */
  | { type: 'hireWaiter' }
  /** Recruta o herói visitante `heroId` (precisa estar pronto, com vaga e taxa paga). */
  | { type: 'recruitHero'; heroId: number }
  /** Dispensa um herói da equipe. */
  | { type: 'dismissHero'; heroId: number }
  /** Move o herói uma posição na equipe (−1 = acima, 1 = abaixo), só de Dia. A ordem define o tank. */
  | { type: 'moveHero'; heroId: number; direction: -1 | 1 }
  /** Revive com ouro um herói caído em combate (só de Dia). */
  | { type: 'reviveHero'; heroId: number }
  /** Aprende um talento da árvore do herói (só de Dia, com ponto livre e fileira aberta). */
  | { type: 'learnTalent'; heroId: number; talentId: string }
  /** Refaz os talentos do herói por ouro (só de Dia): todos os pontos voltam. */
  | { type: 'respecTalents'; heroId: number }
  /** Equipa no herói o item do slot `slotIndex` do estoque (só de Dia). O item que estava no slot do herói volta para o mesmo lugar do estoque. */
  | { type: 'equipItem'; heroId: number; slotIndex: number }
  /** Tira o item do slot do herói e guarda no estoque (só de Dia; precisa de espaço). */
  | { type: 'unequipItem'; heroId: number; slot: GearSlotId }
  /** Sobe 1 nível de um equipamento (de Dia, pago em ouro): no estoque ou vestido num herói. */
  | { type: 'upgradeGear'; target: { slotIndex: number } | { heroId: number; slot: GearSlotId } }
  /** Compra o próximo nível de um upgrade da taverna (só de Dia). */
  | { type: 'buyUpgrade'; upgradeId: UpgradeId }
  /** Repara a taverna em `fraction` do HP máximo (1 = tudo), só de Dia. */
  | { type: 'repairTavern'; fraction: number }
  /** Põe uma receita conhecida num slot do cardápio (ou esvazia com `null`). */
  | { type: 'setMenuSlot'; slotIndex: number; recipeId: RecipeId | null; section?: KitchenQueueId | undefined }
  /** Muda o preço em ouro do prato do slot numa raridade (limitado à faixa do cardápio). */
  | {
      type: 'setMenuPrice';
      slotIndex: number;
      rarity: RarityId;
      price: number;
      section?: KitchenQueueId | undefined;
    }
  /** Nova partida: a run recomeça do zero e o meta (prestígio, relíquias, recordes) fica. */
  /** `seed` fixa a semente da nova run (painel de debug); sem ela, deriva da atual. */
  | { type: 'newRun'; seed?: number | undefined }
  /** Apaga tudo, inclusive o meta. */
  | { type: 'hardReset' }
  /** Compra o próximo nível de uma relíquia com Pontos de Prestígio (só com a run ainda não jogada). */
  | { type: 'buyRelic'; relicId: RelicId }
  /** Debug: soma ouro. */
  | { type: 'debugAddGold'; amount: number }
  /** Debug: aprende todas as receitas. */
  | { type: 'debugUnlockRecipes' }
  /** Debug: vai para o Dia da noite `night` (noites anteriores contam como vencidas). */
  | { type: 'debugJumpToNight'; night: number }
  /** Debug: soma Pontos de Prestígio ao saldo do meta. */
  | { type: 'debugAddPrestige'; amount: number }
  /** Debug: põe na equipe um herói com classe, raridade e nota de Potencial por stat (0–1; 0,5 = neutro). */
  | { type: 'debugAddHero'; classId: HeroClassId; rarity: RarityId; potential: Partial<Record<HeroStatId, number>> }
  /** Debug: sobe `levels` níveis em toda a equipe (XP do nível zerado). */
  | { type: 'debugLevelTeam'; levels: number }
  /** Debug: revive os heróis caídos, de graça. */
  | { type: 'debugReviveTeam' }
  /** Debug: HP da taverna numa fração do máximo (0,1 a 1). */
  | { type: 'debugSetTavernHp'; fraction: number }
  /** Debug: equipamento no estoque, com raridade e nível. */
  | { type: 'debugAddGear'; gearId: GearId; rarity: RarityId; level: number };

/** Comandos com efeito colateral, tratados pelo engine (persistência). */
export type EngineCommand =
  | { type: 'saveNow' }
  | { type: 'exportSave' }
  | { type: 'importSave'; payload: string }
  /** Tenta abrir o save guardado por não ter aberto; se abrir, ele substitui a partida atual. */
  | { type: 'restoreBackup' };

export type ActionErrorCode =
  | 'insufficient-resources'
  | 'unknown-generator'
  | 'unknown-area'
  | 'unknown-unit'
  | 'not-day'
  | 'enemies-left'
  | 'not-night'
  | 'empty-slot'
  | 'unknown-recipe'
  | 'missing-ingredients'
  | 'queue-full'
  | 'inventory-full'
  | 'invalid-order'
  | 'no-stock'
  | 'hero-not-ready'
  | 'team-full'
  | 'unknown-hero'
  | 'hero-not-dead'
  | 'cannot-move'
  | 'unknown-upgrade'
  | 'max-level'
  | 'nothing-to-repair'
  | 'defeated'
  | 'invalid-menu-slot'
  | 'invalid-price'
  | 'already-on-menu'
  | 'wrong-section'
  | 'talent-unavailable'
  | 'no-talents'
  | 'not-gear'
  | 'empty-gear-slot'
  | 'unknown-relic'
  | 'insufficient-prestige'
  | 'run-in-progress';

export type ActionResult = { ok: true; state: GameState } | { ok: false; error: ActionErrorCode; state: GameState };

/** Função que trata uma ação de um tipo. */
export type ActionHandler<T extends GameAction['type']> = (
  state: GameState,
  action: Extract<GameAction, { type: T }>,
  config: SimulationConfig,
) => ActionResult;

/** Uma função por tipo de ação (cada arquivo da pasta cuida de um assunto). */
export type ActionHandlers = { [T in GameAction['type']]: ActionHandler<T> };

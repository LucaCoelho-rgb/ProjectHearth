/**
 * Árvore de talentos dos heróis (Fase 3, Bloco 1, aprovada pelo Luca em 2026-12-13).
 * Apenas dados: as regras de compra ficam em src/core/talents/ e os efeitos no combate em
 * src/core/combat/. Números iniciais; o balanceamento final fica para o Bloco 6 da Fase 3.
 *
 * Cada classe tem 2 caminhos com 3 fileiras: fileira 1 (2 talentos) aberta; fileira 2
 * (2 talentos) com 2 pontos gastos no caminho; fileira 3 (1 talento final) com 4.
 */
import type { HeroClassId, HeroStatId } from './heroes';

/** Efeito de um talento. Cada tipo é uma regra do combate que qualquer talento pode reusar. */
export type TalentEffect =
  /** Soma ao Σ% de um stat (fonte "talentos" na ficha). */
  | { kind: 'stat'; stat: HeroStatId; percent: number }
  /** Troca números da habilidade da classe (o menor `every` vence). */
  | {
      kind: 'special';
      every?: number;
      power?: number;
      revive?: number;
      bearPerSecond?: number;
      tigerBleed?: number;
    }
  /** Troca o bônus das formas do Druída. */
  | { kind: 'form'; bearDefense?: number; tigerSpeed?: number }
  /** Fica sempre numa forma. */
  | { kind: 'fixedForm'; form: 'urso' | 'tigre' }
  /** Na forma de Urso, atrai os ataques mesmo sem ser o tank principal. */
  | { kind: 'bearTaunt' }
  /** Recupera uma fração do dano causado como vida. */
  | { kind: 'lifesteal'; fraction: number }
  /** Dano extra em inimigo abaixo de `below` da vida. */
  | { kind: 'execute'; below: number; bonus: number }
  /** O golpe da habilidade também acerta o inimigo seguinte com `fraction` do dano. */
  | { kind: 'cleave'; fraction: number }
  /** +`perTenth` de ataque para cada 10% de vida perdida. */
  | { kind: 'rage'; perTenth: number }
  /** Recebe `reduction` a menos de dano abaixo de `below` da vida. */
  | { kind: 'lowHpGuard'; below: number; reduction: number }
  /** Uma vez por noite, ao cair, fica com 1 de vida e `seconds` sem receber dano. */
  | { kind: 'undying'; seconds: number }
  /** Dano extra em inimigo sangrando. */
  | { kind: 'bonusVsBleeding'; bonus: number }
  /** A cura atinge todos os heróis feridos. */
  | { kind: 'healAll' }
  /** Os golpes curam o aliado com menos vida em `fraction` do dano. */
  | { kind: 'drain'; fraction: number }
  /** Sem ninguém para curar, a habilidade vira um golpe de `power` × ATQ. */
  | { kind: 'smiteWhenIdle'; power: number }
  /** Os golpes reduzem o ATQ do inimigo em `reduction` por `seconds`. */
  | { kind: 'weaken'; reduction: number; seconds: number }
  /** Troca a cura por um golpe em todos os inimigos (`power` × ATQ); continua revivendo. */
  | { kind: 'shadowForm'; power: number }
  /** De pé, reduz o dano que vaza para a taverna. */
  | { kind: 'tavernGuard'; reduction: number }
  /** Recebe `reduction` a menos de dano. */
  | { kind: 'damageReduction'; reduction: number }
  /** O escudo também cura `fraction` do HP de quem recebe. */
  | { kind: 'shieldHeal'; fraction: number }
  /** Devolve `fraction` do dano recebido a quem bateu. */
  | { kind: 'thorns'; fraction: number }
  /** A habilidade também causa `power` × ATQ no primeiro inimigo. */
  | { kind: 'hammer'; power: number }
  /** +`perEnemy` de ataque por inimigo vivo em campo, até `max`. */
  | { kind: 'zeal'; perEnemy: number; max: number }
  /** Com escudo ativo: dano extra e espinhos multiplicados. */
  | { kind: 'avenger'; bonus: number; thornsMultiplier: number };

export interface TalentDef {
  id: string;
  name: string;
  /** Texto do efeito na interface. */
  text: string;
  classId: HeroClassId;
  /** Caminho dentro da classe (id de `TALENT_PATHS`). */
  path: string;
  /** Fileira: 1, 2 ou 3 (talento final). */
  row: 1 | 2 | 3;
  effects: readonly TalentEffect[];
}

export interface TalentPathDef {
  id: string;
  classId: HeroClassId;
  name: string;
  /** Estilo de jogo, em poucas palavras. */
  style: string;
}

export interface TalentRules {
  /** Ganha 1 ponto a cada N níveis (nível 3, 6, 9...). */
  levelsPerPoint: number;
  /** Pontos gastos no caminho para abrir cada fileira (índice = fileira − 1). */
  rowUnlock: readonly [number, number, number];
  /** Ouro por ponto gasto para refazer os talentos (só de Dia). */
  respecGoldPerPoint: number;
}

export const TALENT_RULES: TalentRules = {
  levelsPerPoint: 3,
  rowUnlock: [0, 2, 4],
  respecGoldPerPoint: 20,
};

export const TALENT_PATHS: Record<string, TalentPathDef> = {
  furia: { id: 'furia', classId: 'barbaro', name: 'Fúria', style: 'explosão' },
  berserker: { id: 'berserker', classId: 'barbaro', name: 'Berserker', style: 'aguenta a pancadaria' },
  urso: { id: 'urso', classId: 'druida', name: 'Urso', style: 'tanque' },
  tigre: { id: 'tigre', classId: 'druida', name: 'Tigre', style: 'dano' },
  luz: { id: 'luz', classId: 'sacerdote', name: 'Luz', style: 'cura' },
  sombra: { id: 'sombra', classId: 'sacerdote', name: 'Sombra', style: 'dano e drenagem' },
  protecao: { id: 'protecao', classId: 'paladino', name: 'Proteção', style: 'tanque' },
  retribuicao: { id: 'retribuicao', classId: 'paladino', name: 'Retribuição', style: 'dano devolvido' },
};

const t = (
  id: string,
  classId: HeroClassId,
  path: string,
  row: 1 | 2 | 3,
  name: string,
  text: string,
  ...effects: TalentEffect[]
): TalentDef => ({ id, classId, path, row, name, text, effects });

const LIST: TalentDef[] = [
  // Bárbaro: Fúria
  t('lamina_afiada', 'barbaro', 'furia', 1, 'Lâmina Afiada', '+10% ATQ', {
    kind: 'stat',
    stat: 'attack',
    percent: 0.1,
  }),
  t('golpe_pesado', 'barbaro', 'furia', 1, 'Golpe Pesado', 'Golpe Brutal de 2,5× para 3×', {
    kind: 'special',
    power: 3,
  }),
  t('ritmo_de_guerra', 'barbaro', 'furia', 2, 'Ritmo de Guerra', 'Golpe Brutal a cada 3 ações (era 4)', {
    kind: 'special',
    every: 3,
  }),
  t('executor', 'barbaro', 'furia', 2, 'Executor', '+50% de dano em inimigo abaixo de 30% da vida', {
    kind: 'execute',
    below: 0.3,
    bonus: 0.5,
  }),
  t(
    'carnificina',
    'barbaro',
    'furia',
    3,
    'Carnificina',
    'Golpe Brutal também acerta o inimigo seguinte com 50% do dano',
    {
      kind: 'cleave',
      fraction: 0.5,
    },
  ),
  // Bárbaro: Berserker
  t('pele_grossa', 'barbaro', 'berserker', 1, 'Pele Grossa', '+12% HP', { kind: 'stat', stat: 'hp', percent: 0.12 }),
  t('sede_de_sangue', 'barbaro', 'berserker', 1, 'Sede de Sangue', 'Recupera 10% do dano causado como vida', {
    kind: 'lifesteal',
    fraction: 0.1,
  }),
  t('ira_crescente', 'barbaro', 'berserker', 2, 'Ira Crescente', '+3% ATQ para cada 10% de vida perdida', {
    kind: 'rage',
    perTenth: 0.03,
  }),
  t('sem_dor', 'barbaro', 'berserker', 2, 'Sem Dor', 'Recebe 15% menos dano abaixo de 50% da vida', {
    kind: 'lowHpGuard',
    below: 0.5,
    reduction: 0.15,
  }),
  t(
    'imortal',
    'barbaro',
    'berserker',
    3,
    'Imortal',
    'Uma vez por noite, ao cair, fica com 1 de vida e 3s sem receber dano',
    {
      kind: 'undying',
      seconds: 3,
    },
  ),
  // Druída: Urso
  t('couro_de_urso', 'druida', 'urso', 1, 'Couro de Urso', '+15% HP', { kind: 'stat', stat: 'hp', percent: 0.15 }),
  t('regeneracao_forte', 'druida', 'urso', 1, 'Regeneração Forte', 'Regeneração de 1% para 1,5% do HP por segundo', {
    kind: 'special',
    bearPerSecond: 0.015,
  }),
  t('casca_de_carvalho', 'druida', 'urso', 2, 'Casca de Carvalho', 'Forma de Urso dá +75% DEF (era +50%)', {
    kind: 'form',
    bearDefense: 0.75,
  }),
  t('rugido', 'druida', 'urso', 2, 'Rugido', 'Na forma de Urso, atrai os ataques mesmo sem ser o tank principal', {
    kind: 'bearTaunt',
  }),
  t(
    'espirito_do_urso',
    'druida',
    'urso',
    3,
    'Espírito do Urso',
    'Fica sempre na forma de Urso; Regeneração a cada 3 ações',
    { kind: 'fixedForm', form: 'urso' },
    { kind: 'special', every: 3 },
  ),
  // Druída: Tigre
  t('garras_afiadas', 'druida', 'tigre', 1, 'Garras Afiadas', '+10% ATQ', {
    kind: 'stat',
    stat: 'attack',
    percent: 0.1,
  }),
  t('ferida_profunda', 'druida', 'tigre', 1, 'Ferida Profunda', 'Sangramento de 50% para 80% do dano', {
    kind: 'special',
    tigerBleed: 0.8,
  }),
  t('agilidade_felina', 'druida', 'tigre', 2, 'Agilidade Felina', 'Forma de Tigre dá +30% de velocidade (era +20%)', {
    kind: 'form',
    tigerSpeed: 0.3,
  }),
  t('cacador', 'druida', 'tigre', 2, 'Caçador', '+25% de dano em inimigo sangrando', {
    kind: 'bonusVsBleeding',
    bonus: 0.25,
  }),
  t(
    'espirito_do_tigre',
    'druida',
    'tigre',
    3,
    'Espírito do Tigre',
    'Fica sempre na forma de Tigre; Garras a cada 3 ações',
    { kind: 'fixedForm', form: 'tigre' },
    { kind: 'special', every: 3 },
  ),
  // Sacerdote: Luz
  t('maos_benditas', 'sacerdote', 'luz', 1, 'Mãos Benditas', 'Cura de 30% para 40% do HP', {
    kind: 'special',
    power: 0.4,
  }),
  t('fe_inabalavel', 'sacerdote', 'luz', 1, 'Fé Inabalável', '+20% DEF', {
    kind: 'stat',
    stat: 'defense',
    percent: 0.2,
  }),
  t('graca', 'sacerdote', 'luz', 2, 'Graça', 'Cura a cada 2 ações (era 3)', { kind: 'special', every: 2 }),
  t('ressurreicao', 'sacerdote', 'luz', 2, 'Ressurreição', 'Revive com 60% do HP (era 35%)', {
    kind: 'special',
    revive: 0.6,
  }),
  t('luz_divina', 'sacerdote', 'luz', 3, 'Luz Divina', 'A cura atinge todos os heróis feridos', { kind: 'healAll' }),
  // Sacerdote: Sombra
  t('palavra_de_dor', 'sacerdote', 'sombra', 1, 'Palavra de Dor', '+20% ATQ', {
    kind: 'stat',
    stat: 'attack',
    percent: 0.2,
  }),
  t('drenar', 'sacerdote', 'sombra', 1, 'Drenar', 'Ataques curam o aliado com menos vida em 50% do dano', {
    kind: 'drain',
    fraction: 0.5,
  }),
  t(
    'pacto_sombrio',
    'sacerdote',
    'sombra',
    2,
    'Pacto Sombrio',
    'Sem ninguém para curar, a habilidade vira um golpe de 2,5×',
    {
      kind: 'smiteWhenIdle',
      power: 2.5,
    },
  ),
  t('definhar', 'sacerdote', 'sombra', 2, 'Definhar', 'Ataques reduzem em 15% o ATQ do inimigo por 5s', {
    kind: 'weaken',
    reduction: 0.15,
    seconds: 5,
  }),
  t(
    'forma_de_sombra',
    'sacerdote',
    'sombra',
    3,
    'Forma de Sombra',
    'Troca a cura por um golpe em todos os inimigos (1× ATQ) a cada 3 ações; continua revivendo',
    { kind: 'shadowForm', power: 1 },
    { kind: 'special', every: 3 },
  ),
  // Paladino: Proteção
  t('bastiao', 'paladino', 'protecao', 1, 'Bastião', '+15% HP', { kind: 'stat', stat: 'hp', percent: 0.15 }),
  t('escudo_reforcado', 'paladino', 'protecao', 1, 'Escudo Reforçado', 'Escudo de 20% para 30% do HP', {
    kind: 'special',
    power: 0.3,
  }),
  t('vigilia', 'paladino', 'protecao', 2, 'Vigília', 'Escudo a cada 3 ações (era 4)', { kind: 'special', every: 3 }),
  t('muralha_viva', 'paladino', 'protecao', 2, 'Muralha Viva', 'De pé, reduz em 20% o dano que vaza para a taverna', {
    kind: 'tavernGuard',
    reduction: 0.2,
  }),
  t(
    'guardiao_eterno',
    'paladino',
    'protecao',
    3,
    'Guardião Eterno',
    'Recebe 25% menos dano; o escudo também cura 10% do HP de quem recebe',
    { kind: 'damageReduction', reduction: 0.25 },
    { kind: 'shieldHeal', fraction: 0.1 },
  ),
  // Paladino: Retribuição
  t('fervor', 'paladino', 'retribuicao', 1, 'Fervor', '+15% ATQ', { kind: 'stat', stat: 'attack', percent: 0.15 }),
  t(
    'espinhos_sagrados',
    'paladino',
    'retribuicao',
    1,
    'Espinhos Sagrados',
    'Devolve 20% do dano recebido a quem bateu',
    {
      kind: 'thorns',
      fraction: 0.2,
    },
  ),
  t(
    'martelo_da_justica',
    'paladino',
    'retribuicao',
    2,
    'Martelo da Justiça',
    'A habilidade também causa 1,5× ATQ no primeiro inimigo',
    {
      kind: 'hammer',
      power: 1.5,
    },
  ),
  t('zelo', 'paladino', 'retribuicao', 2, 'Zelo', '+5% ATQ por inimigo vivo em campo (máx. +25%)', {
    kind: 'zeal',
    perEnemy: 0.05,
    max: 0.25,
  }),
  t(
    'vingador',
    'paladino',
    'retribuicao',
    3,
    'Vingador',
    'Com escudo ativo, causa +50% de dano e os Espinhos devolvem o dobro',
    {
      kind: 'avenger',
      bonus: 0.5,
      thornsMultiplier: 2,
    },
  ),
];

export const TALENTS: Record<string, TalentDef> = Object.fromEntries(LIST.map((d) => [d.id, d]));
export const TALENT_IDS: readonly string[] = LIST.map((d) => d.id);

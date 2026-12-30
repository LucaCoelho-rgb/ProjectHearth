# Changelog

Histórico de versões do Hearth. Regras em [CLAUDE.md](CLAUDE.md#versionamento).
Cada versão tem uma tag `vX.Y.Z` no GitHub, criada automaticamente quando o PR que muda a versão é mergeado.

## [Não lançado]
- Status: Fase 2 concluída (aceite validado por Luca na v0.2.12); registra o merge do #25. Balanceamento fica para a Fase 3 (#26).
- Docs: configuração das skills do Matt Pocock em `CLAUDE.md` e `docs/agents/` (#46). Registra o merge do #47.

## [0.3.31] - 2026-12-30 — Achados 3 a 9 da auditoria semanal
Correções da auditoria da v0.3.21, conferidas de novo na v0.3.30.
- **Celular (achado 3):** entre 360 e 430 px a página não vaza mais para o lado: abas, botões da equipe e estoque quebram linha.
- **Nomes (4):** herói novo recebe um nome que ninguém da equipe nem dos visitantes está usando. Nomes já repetidos em partidas salvas continuam.
- **Alimentado (5):** de Dia, o herói que ainda vai comer mostra "Precisa de 1 prato à noite"; "Alimentado" só aparece à Noite.
- **Maldições (6):** a perda de ATQ mais forte vale; o Lamento do Espectro (−15%) não apaga mais o Definhar do Lich (−20%).
- **Reparo (7):** o HP oferecido é exatamente o que falta na barra. Se falta menos de 1 HP (a barra já mostra cheia), o botão fica desligado.
- **Grafia (8):** "Druída" vira "Druida" no jogo.
- **Dispensar (9):** só de Dia, como tirar os itens (decisão do Luca).
- Registra o merge do #61.

## [0.3.30] - 2026-12-30 — Conferência final do rebalanceamento
Fase 3, Bloco 6, fecha o rebalanceamento (Luca escolheu depois dos testes do bot; tabela em playtests/testes-locais-reliquias.md).
- **Muralhas e Reforço** voltam a ter teto de 5 níveis: com eles sem teto, a taverna quase não caía e quase toda run com relíquias no máximo chegava à noite 100. Fogão e Despensa continuam sem teto.
- **Curva da noite:** depois da noite 45, os inimigos ganham +18% de HP e ATQ por noite (era +12%).
- **Resultado no bot:** sem relíquias, os otimizados ficam em 57/58 noites (meta 40–60); com tudo no máximo, 30%/25% das runs chegam à noite 100 (meta ~1 em 3).
- Registra o merge do #60.

## [0.3.29] - 2026-12-27 — Nível de itens e melhorias
Fase 3, Bloco 6, PR 7 do rebalanceamento (B7; entrevista com o Luca em 2026-12-27).
- **Melhorar item:** de Dia, o botão "Melhorar" sobe 1 nível de um equipamento, no estoque ou vestido num herói, por 10g × raridade (Comum 1, Incomum 1,5, Raro 2, Épico 3) × 1,5^(nível − 1). Sem teto. Cada nível dá +10% no bônus do item, como já era.
- **Propriedades sorteadas:** equipamentos que caem ganham 0/1/2/3 propriedades por raridade, sem repetir, do pool do slot: Arma ATQ, chance de crítico, dano de crítico ou velocidade; Armadura DEF ou HP; Acessório qualquer um. No nível 1: ATQ +0,25, DEF +0,25, HP +2, crítico +0,25%, dano de crítico +0,75%, velocidade +0,005 (um quarto da proposta inicial, escolha do Luca depois do bot), × raridade e +10% por nível do item. Inimigos não têm propriedades.
- **Encantamentos:** itens épicos já sorteiam um encantamento padrão do slot quando houver algum na lista (fogo, queimadura, congelamento...); a lista começa vazia.
- **Melhorias da taverna:** Muralhas, Reforço, Fogão e Despensa ficam sem teto; o Reforço passa a multiplicar o dano por 0,9 a cada nível e o Fogão o tempo de preparo por 0,85 (antes −10% e −15% somados). Cardápio, Linhas e Salão mantêm o teto. O custo de cada nível cresce ×1,5 (era ×1,6).
- **Tela:** botão "Melhorar (Xg)" com ícone novo (`basicos/melhorar_item`) no estoque e nos equipamentos do herói; propriedades aparecem no texto do item; melhorias sem teto mostram só o nível.
- Registra o merge do #59.

## [0.3.28] - 2026-12-27 — Reputação, demanda e preço calculado
Fase 3, Bloco 6, PR 6 do rebalanceamento (B3; entrevista com o Luca em 2026-12-27).
- **Reputação em níveis:** cada prato ou bebida vendido dá 1 ponto; cada golpe direto na taverna (inimigo sem herói de pé, ou sobrevivente no amanhecer) tira 2. Do nível L para o L+1 custa 5 × (L + 1) pontos, até o nível 10 (275 pontos); os pontos vão até 325, com 50 de folga no nível 10, e o nível cai se eles caírem abaixo do necessário. Zera a cada run.
- **Efeitos do nível:** +3 pontos percentuais na chance de o cliente entrar e +2% no preço recomendado por nível. Prato sem preço escolhido passa a cobrar o recomendado novo.
- **Demanda:** cada venda de um prato no dia tira 3% da chance de entrar de quem quer aquele prato (×0,97 por venda); volta a 100% no amanhecer.
- **Preço recomendado calculado:** valor dos ingredientes (comum 2, incomum 4, raro 8, épico 13) × margem da raridade do prato (1,5/1,5/1,6/1,55; bebidas 1). Bife, Carne Cozida Fina, Filé e Cerveja ficam iguais; a Salada de Frutas passa de 5/10g para 6/12g (e as Frutas saem um pouco menos na coleta, que usa o preço dos pratos).
- **Tela:** painel de Reputação com nível, pontos até o próximo, efeitos e ícone novo (`basicos/reputacao`); o cardápio mostra a demanda de hoje de cada prato.
- Save v31: os pontos de reputação começam nas vendas já feitas (até 325) e a demanda começa cheia.
- Registra o merge do #58.

## [0.3.27] - 2026-12-27 — Curva da noite
Fase 3, Bloco 6, PR 5 do rebalanceamento (B2; Luca escolheu depois de testes locais do bot em 2026-12-27).
- **Escala dos inimigos:** +7% de HP e ATQ por noite até a noite 45 e +12% por noite depois (antes, +7% sem mudança).
- **Noite leve depois do chefe:** a onda da noite seguinte a um chefe tem 25% a menos de orçamento.
- **Itens dos inimigos:** o HP, ATQ e DEF fixos dos itens (hoje, a Espada) somam depois da escala da noite, em vez de serem multiplicados por ela. A Armadura e o Amuleto, que dão atributos, ficam como estão.
- Registra o merge do #57.

## [0.3.26] - 2026-12-26 — Força e Constituição
Fase 3, Bloco 6, PR 4 do rebalanceamento (entrevista com o Luca em 2026-12-26).
- **Atributos:** Força e Constituição entram ao lado da Agilidade, em números inteiros. Força multiplica o ATQ e Constituição multiplica o HP (100 = ×1); a DEF ganha 66% do que a Constituição sobe. Bárbaro 100/60, Druida 70/80, Sacerdote 40/60 e Paladino 60/100 (Força/Constituição); a Agilidade passa a 60/40/20/20.
- **De onde vem o crescimento:** Potencial, raridade, nível e Estandarte Antigo sobem só os atributos; HP, ATQ e DEF saem deles. O herói nível 1 neutro tem os mesmos números de antes. Como a DEF leva 66%, raridade e nível sobem a DEF um pouco menos que antes.
- **Itens:** Armadura dá +10 de Constituição e Amuleto dá +10 de Agilidade e +5 de Constituição (antes DEF e HP fixos). A Espada segue dando ATQ.
- **Crítico:** a mesma conta na escala nova: +0,5% de chance e +1% de dano a cada 10 de Agilidade.
- **Inimigos:** ainda sem atributos próprios. Potencial e raridade seguem direto em HP, ATQ e DEF; a Armadura e o Amuleto que vestem mudam os atributos, com a mesma conta dos heróis.
- **Ficha e debug:** blocos de Força e Constituição com ícones novos e a linha "Atributos" no HP, ATQ e DEF; o herói de debug escolhe Potencial de Força, Constituição, Agilidade e Velocidade.
- Save v30: o Potencial de ATQ vira o de Força e a média do de HP e DEF vira o de Constituição.
- Registra o merge do #56.

## [0.3.25] - 2026-12-26 — Agilidade, crítico e nível com rendimento menor
Fase 3, Bloco 6, PR 3 do rebalanceamento (entrevista com o Luca em 2026-12-26).
- **Agilidade:** stat novo. Bárbaro começa com 6, Druida com 4, Sacerdote e Paladino com 2. Cresce com Potencial, raridade, nível e Estandarte Antigo, como HP, ATQ e DEF.
- **Crítico:** chance de 5% + 0,5% por ponto de Agilidade e dano de 150% + 1% por ponto, no ataque normal e nas habilidades que causam dano (não na cura, no sangramento nem na taverna). O registro da noite marca o golpe crítico. Os inimigos ainda não têm crítico.
- **Nível:** +8% por nível até o nível 20 e +4% por nível depois (antes, +8% sem fim). Agora vale também para a Agilidade.
- **Velocidade no Potencial:** sorteada em ±15% (os outros stats seguem em ±45%), sem raridade. Vale para heróis e inimigos.
- **Ficha:** linha de Agilidade com ícone novo e a chance e o dano de crítico.
- Save v29: combatentes de uma noite em andamento entram sem crítico até a próxima noite.
- Registra o merge do #55.

## [0.3.24] - 2026-12-26 — Estrutura de efeitos, propriedades de item e etiquetas
Fase 3, Bloco 6, PR 2 do rebalanceamento. Só estrutura: nenhum número do jogo muda.
- **Efeitos com prazo (B1):** o herói pode ter efeitos que mudam um stat por algumas noites. Eles aparecem na ficha em "Fome e efeitos" e caem no amanhecer em que o prazo acaba. Por enquanto nada cria efeitos; os eventos vão usar.
- **Propriedades no item (B4):** o equipamento pode guardar stats extras sorteados, somados ao bônus do tipo e mostrados no item. Os drops continuam saindo sem propriedades até o PR da B7 definir quanto cada uma vale.
- **Etiquetas (B5):** inimigos e classes ganham etiquetas (morto-vivo, espírito, carne, sagrado, selvagem). Nenhuma regra usa ainda.
- Saves antigos carregam sem mudança (os campos novos são opcionais).
- Registra o merge do #54.

## [0.3.23] - 2026-12-26 — Números novos das relíquias
Fase 3, Bloco 6, PR 1 do rebalanceamento (entrevista com o Luca em 2026-12-26, depois de testes locais do bot).
- **Relíquias:** Estandarte Antigo +8% de HP/ATQ/DEF por nível (era 5%), Bolsa do Mercador +10% no ouro das vendas (era 5%), Baú sem Fundo +4 slots (era 2), Cofre Herdado +25 de ouro inicial (era 10), Martelo do Mestre de Obras −15% no reparo (era 10%). Tomo, Pé de Coelho, Sangue Nobre e todos os custos ficam iguais: quem joga bem continua comprando tudo em cerca de 20 runs.
- Saves com o Baú sem Fundo ganham os slots novos ao carregar.
- Registra o merge do #53.

## [0.3.22] - 2026-12-26 — Importar com confirmação e PP depois da derrota
Achados 1 e 2 da auditoria semanal da v0.3.21, corrigidos a pedido do Luca. Os achados 3 a 9 ficam para depois do rebalanceamento.
- **Importar:** o botão da partida pede um segundo clique ("Substituir a partida atual?"), como o "Hard reset". Antes, um clique trocava a partida pelo save da caixa de texto. "Importar e jogar", no menu inicial, pede a mesma confirmação.
- **Derrota e relíquias:** quem recarrega a página na tela de derrota e abre "Prestígio e relíquias" no menu agora recebe os PP da partida perdida e já pode comprar. Antes, o saldo aparecia sem eles e a loja ficava fechada.
- **Testes de tela:** primeiros testes automáticos da UI (`src/ui/App.test.tsx`, com happy-dom), um para cada correção acima.
- Registra o merge do #52.

## [0.3.21] - 2026-12-25 — Preço dos pratos em ouro e correções das auditorias
Achados das auditorias da v0.3.20 (código e navegador), corrigidos a pedido do Luca.
- **Debug:** o "+100" de ouro não conta mais como ouro ganho na partida (não infla pontuação nem PP).
- **Amanhecer:** inimigo que ficou na fila bate na taverna com os talentos de stat da noite (ex.: Ossos Afiados +20% ATQ), como os que entraram.
- **Garras (Druída Tigre):** golpe esquivado pelo Intangível do Espectro não deixa sangramento.
- **Herói caído:** perde Definhar e corte de cura ao cair; se for revivido na mesma noite, volta sem eles.
- **Preço dos pratos em ouro** (decisões do Luca em 2026-12-25): o ajuste em % virou −1g/+1g no preço cobrado, um preço por raridade, de metade ao dobro do recomendado, com −5g/+5g nos pratos de 20g ou mais. A chance de entrar usa o preço cobrado, então preços diferentes não rendem mais igual (antes, Cerveja a 90% e a 100% custava o mesmo).
- **Pedido de prato + bebida:** a chance usa a conta total (soma cobrada ÷ soma recomendada), não a média dos itens.
- **Ouro com fração:** Bolsa do Mercador e taverna danificada não arredondam mais cada venda; a tela mostra o total inteiro. Prato novo no slot começa no preço recomendado. Save v28: a % vira o preço em ouro que já era cobrado. Preço igual ao recomendado acompanha mudanças futuras do recomendado.
- Registra o merge do #51 e a conclusão do Bloco 5.

## [0.3.20] - 2026-12-25 — Inimigos novos
Fase 3, Bloco 5, etapa 5 (decisões do Luca em 2026-12-24 e 2026-12-25).
- **Carniçal** (noite 12, custo 2, incomum, 30/7/1/1,3): Garras Perfurantes, golpes ignoram 50% da DEF. Talentos: Frenesi +20% velocidade (15), Dilacerar ignora 75% da DEF (30), Banquete cura 30% do dano causado (45).
- **Espectro** (noite 16, custo 3, incomum e raro na 25, 28/8/2/1,0): Assombrar, ignora a provocação e ataca o herói com menos vida. Talentos: Toque Gélido +20% ATQ (15), Intangível 20% de evitar golpes e habilidades, não o sangramento (30), Lamento −15% ATQ nos heróis por 5 s ao cair (45).
- **Cavaleiro da Morte** (noite 20, custo 6, raro, 90/10/12/0,7): Aura de Terror, os outros inimigos vivos têm +15% DEF (auras não somam); Ceifar a cada 3 ações, 0,5 × ATQ em todos. Talentos: Armadura Maldita +25% HP (30), Ceifar a cada 2 ações (45).
- **Abominação** (chefe a partir da 22, épica, 260/12/6/0,6): Vômito Pútrido a cada 4 ações, 0,5 × ATQ em todos e −30% de cura por 5 s; ao cair solta 3 Zumbis invocados (respeitando o limite de campo). Evolui da 2ª aparição: Carne Inchada +25% HP, Ninhada 5 Zumbis, Vômito a cada 3 ações. Dá o mesmo que o Lich.
- **Chefes:** um por noite; da noite 22 em diante a Abominação e o Lich se revezam (`bossAt`). O Lich evolui nas 17/27/37, a Abominação nas 32/42/52. Os dois podem vir equipados.
- XP = 10 × custo; ouro 3/5/10. Talentos podem ter degrau próprio (`tier`), usado pelo Cavaleiro, que não tem talento na 15.
- **Registro da noite:** linha para o Intangível (`dodge`); Lamento usa a de Definhar e os Zumbis da Abominação a de invocação.
- Ícones SVG dos 4 inimigos.
- **Escala dos inimigos:** 10% → 7% de HP e ATQ por noite (`combat.scalingPerNight`), escolhida pelo Luca após testes locais do bot: com o bloco completo, os otimizados ficam com mediana 51 e 42 (alvo 40–60).
- Status: registra o merge do #50.

## [0.3.19] - 2026-12-25 — Talentos de vilão
Fase 3, Bloco 5, etapa 4 (decisões do Luca em 2026-12-24 e 2026-12-25).
- **Talentos de vilão:** o Esqueleto, o Zumbi e o Necromante ganham o 1º, 2º e 3º talento nas noites 15, 30 e 45, acumulando. Sem aviso antes da noite.
  - Esqueleto: Ossos Afiados (+20% ATQ), Remontar (25% de chance de voltar com 30% do HP, uma vez) e Legião (+5% ATQ por outro Esqueleto vivo, até +25%).
  - Zumbi: Carne Podre (+25% HP), Mordida Infecta (herói atingido recebe 30% menos cura por 5 s) e Horda (Provocar também cura 10% do HP).
  - Necromante: Ritual Rápido (invoca a cada 2 ações), Erguer Zumbi (uma invocação em cada 3 é um Zumbi) e Elo Sombrio (invocados e escolta com +30% HP e ATQ).
- **Lich:** evolui por aparição a partir da noite 15: Filactéria (volta uma vez com 40% do HP), Nova Sombria a cada 3 ações e Definhar (−20% ATQ nos heróis atingidos por 6 s). Até a Abominação entrar (v0.3.20), o Lich aparece em toda noite de chefe, então os poderes chegam nas noites 17, 22 e 27; com a alternância, nas 17, 27 e 37.
- Talentos de stat multiplicam o valor final (+20% vale +20% em qualquer noite). Invocados também têm os talentos da noite. Dados em `ENEMIES[].talents`, noites em `combat.villainTalents`, regras em `src/core/combat/villain.ts`.
- **Registro da noite:** linhas para Remontar, Filactéria, Horda e Definhar.
- Save v27: combatentes ganham `healCut` e `summons`; migrações de combatentes usam um helper só.
- Status: registra o merge do #49.

## [0.3.18] - 2026-12-25 — Equipamentos dos inimigos
Fase 3, Bloco 5, etapa 3 (decisões do Luca em 2026-12-22, 2026-12-24 e 2026-12-25).
- **Inimigos equipados:** cada slot (Espada, Armadura, Amuleto) tem chance própria de vir com item: 0 até a noite 20, depois +1% por noite, até 40% (noite 60); valores escolhidos pelo Luca nos testes locais do bot. O item tem a raridade do inimigo e o nível pela fórmula nova. O bônus entra como fixo e é multiplicado pela raridade e pela escala da noite. O Lich também pode vir equipado; invocados nunca vêm. Config em `gearRules.enemyGear`.
- **XP:** cada item vestido dá +15% do XP do inimigo (até +45%).
- **Drop:** a chance não mudou e o item continua sorteado (não vem do que o inimigo veste).
- **Nível dos itens:** max(1, ⌊noite² / (100 + noite)⌋) para drops e itens dos inimigos (antes, nível = noite). Noite 20 → 3, 50 → 16, 100 → 50. Campo `gearRules.levelCurve`.
- **Combate:** ícone de equipado no inimigo.
- Save v26: combatentes ganham `gear` (0 nas noites em andamento de saves antigos).
- Status: registra o merge do #48.

## [0.3.17] - 2026-12-25 — Potencial dos inimigos
Fase 3, Bloco 5, etapa 2 (rework dos vilões; decisões do Luca em 2026-12-24 e 2026-12-25).
- **Potencial dos inimigos:** cada inimigo sorteia Potencial em HP, ATQ e DEF ao entrar em campo (invocados também), com a mesma curva dos heróis e tetos pela noite. O lado positivo vai de 0 na noite 1 até +45% na noite 40. O negativo fica em −45% até a noite 40 e some na noite 80. Config própria em `combat.enemyPotential`, então o Sangue Nobre não afeta os inimigos.
- **Modo debug:** com `?debug=1`, o painel de combate mostra a nota de Potencial de cada inimigo (0–100%). Fora do debug ela não aparece, até o tutorial. O flag `DEBUG` foi para `src/ui/debug.ts`.
- **Painel de debug, controles novos** (pedido do Luca): +10 Pontos de Prestígio; herói direto na equipe com classe, raridade e nota de Potencial por stat (HP, ATQ e DEF, cada um 0–100%; 50% = neutro); +5 níveis para a equipe; reviver caídos de graça (de Dia); HP da taverna em 100%, 50% ou 10%; equipamento no estoque com tipo, raridade e nível. Ações `debugAddPrestige`, `debugAddHero`, `debugLevelTeam`, `debugReviveTeam`, `debugSetTavernHp`, `debugAddGear`.
- Save v25: combatentes ganham `potential` (null nos heróis e nas noites em andamento de saves antigos).
- Status: registra o merge do #46 e do #47.

## [0.3.16] - 2026-12-25 — Proteção dos saves e correções da auditoria
Ajustes da auditoria de código de 2026-12-24 (achados 1 a 20, pedidos por Luca). Status: registra o merge do #45.
- **Save que não abre não é mais apagado:** antes de começar uma partida nova, o jogo guarda o save antigo em `hearth.save.backup`. O menu inicial avisa e tem o botão "Tentar abrir o save guardado". O hard reset apaga também essa cópia.
- **Rebalanceamento não invalida saves:** ao carregar, `fitToBalance` (`src/core/save/fit.ts`) ajusta estoque, cardápio, preços, upgrades e relíquias aos números atuais. Itens nunca são descartados. Upgrade ou relíquia acima do nível máximo atual desce para o máximo.
- Teste fixo com um save da v0.3.14 (`src/core/fixtures/`): se uma mudança impedir esse save de abrir, o CI falha.
- **Falha ao gravar não para o jogo:** aparece um aviso e o jogo tenta de novo no próximo autosave. "Nova partida" e o hard reset não apagam mais o save antes de gravar o novo.
- **Duas abas:** a aba aberta por último é a que vale. A mais antiga para, avisa e não grava mais (chave `hearth.tab`).
- **Tank:** o Druída com Espírito do Tigre não ocupa mais a vaga de tank. Combate e tela usam a mesma função (`canTank`).
- **Heróis à noite:** quem já recebeu o prato (esperando atendimento ou comendo) pernoita e paga, em vez de ir embora.
- **Cozinha:** um prato pronto sem espaço não segura mais os outros que cabem; "tudo pronto em" considera as linhas de produção corretamente.
- **Números na tela:** a carga da habilidade no combate usa os talentos; o XP do relatório e os preços do cardápio e do salão incluem relíquias e a perda por dano na taverna.
- **Dispensar herói:** é recusado se o estoque não tem espaço para os itens equipados (antes, os itens se perdiam).
- **"Reparar tudo"** custa o mesmo que repetir o reparo de 25%: do zero, 99 de ouro em vez de 120.
- **Herói na porta:** o tempo de espera e o pernoite usam quanto falta do Dia no momento da chegada, então o resultado não depende mais do tamanho do passo da simulação.
- **Textos com números** (fórmula da pontuação e do prestígio, fome, pontos de talento, custo de refazer) vêm do balanceamento.
- **Leitor de tela:** a barra do topo anuncia só a troca de fase, não cada segundo.
- **Estoque:** descartar a pilha inteira ou um equipamento pede confirmação (segundo clique em "Confirmar?"). Descartar 1 unidade continua direto.
- Página de prévia dos ícones: entram as 8 relíquias e o prestígio.
- Código: janela única (`Modal`) para ficha, talentos e equipamentos; uma só função para "a onda acabou" (`waveCleared`); código sem uso removido (regras antigas de cliente, `applyCollection`, `selectCustomerInterval`, "em breve" da ficha, campos que nada lia).
- Testes para os talentos de combate que não tinham nenhum; o CI também roda `npm run build`.
- O formato do save não mudou.

## [0.3.15] - 2026-12-24 — Regras de base dos vilões
Fase 3, Bloco 5, etapa 1 de 5 (rework dos vilões, aprovado por Luca em 2026-12-24). Corrige as regras que deixavam o fim de jogo sem risco no lote L007.
- **Dano mínimo:** todo golpe causa pelo menos 10% do ataque bruto (antes, 1). Vale para heróis e inimigos. Campo novo `combat.minDamageFraction`.
- **Ritmo de entrada:** o intervalo entre inimigos é 2 s até a noite 10 e cai 0,05 s por noite até 0,75 s (noite 35), para a onda inteira chegar. Campo novo `combat.spawnIntervalDecay`.
- **Amanhecer:** cada inimigo que sobra (em campo ou na fila) bate uma vez na taverna com o ATQ, reduzido pelo Reforço, e pode derrubar a taverna. O relatório da noite mostra quantos sobraram e o dano. Campo novo `combat.dawnSurvivorHit`.
- **Escala por noite:** HP e ATQ dos inimigos crescem 10% por noite (antes 8%).
- Save v24: o relatório da noite ganha `dawnSurvivors` e `dawnDamage` (0 nos saves antigos).
- Status: registra o merge do #44 e o fim do Bloco 3.

## [0.3.14] - 2026-12-19 — Relíquias de mecânica
Fase 3, Bloco 3, etapa 4 de 4 (aprovado por Luca em 2026-12-19). Fecha o Bloco 3; as relíquias de offline ficam para o Bloco 4.
- **Pé de Coelho:** +20% na chance de drop de equipamento por nível (base 4, máx. 5). O chefe continua dropando sempre. Campo novo `gearRules.dropMultiplier`.
- **Sangue Nobre:** o lado negativo do Potencial dos heróis novos encolhe 9 pontos por nível (base 6, máx. 4): −45% → −36% → −27% → −18% → −9%. A nota do Potencial continua medida na faixa cheia de ±45%. Campo novo `potential.negativeRange`.
- **Martelo do Mestre de Obras:** −10% no custo do reparo da taverna por nível (base 2, máx. 5). Campo novo `tavern.repairMultiplier`.
- Ícones novos: `reliquias/pe_de_coelho`, `reliquias/sangue_nobre`, `reliquias/martelo_mestre`.
- Status: registra o merge do #43.

## [0.3.13] - 2026-12-19 — Relíquias e tela de Prestígio
Fase 3, Bloco 3, etapa 3 de 4 (relíquias aprovadas por Luca em 2026-12-19; números finais no Bloco 6).
- **Catálogo de relíquias** em `src/data/relics.ts`. O custo do nível N é base × N, com máximo de 5 níveis. Nesta versão entram as cinco relíquias numéricas:
  - **Tomo do Veterano:** +10% de XP dos heróis por nível (base 3).
  - **Estandarte Antigo:** +5% de HP, ATQ e DEF dos heróis por nível (base 5). Aparece na linha "Relíquias" da ficha de stats.
  - **Bolsa do Mercador:** +5% no ouro das vendas por nível (base 3).
  - **Baú sem Fundo:** +2 slots no estoque por nível (base 2).
  - **Cofre Herdado:** +10 de ouro no começo da run por nível (base 2).
- **Tela de Prestígio** no menu ("Prestígio e relíquias"). A compra só vale entre as partidas, com a run atual ainda não jogada, e já aplica o ouro e o estoque extras nessa run. Depois da derrota, o botão "Menu e relíquias" fecha a run (os PP entram no saldo) e abre essa tela. Componente novo `RelicsPanel`, ação `buyRelic`, seletor `selectRelics`.
- Os efeitos de ritmo entram na configuração da simulação (`relicConfig` em `src/core/relics/`, usada no `step`, nas ações e nas abas). Os de começo de run entram no `createInitialState`.
- Ícones novos em `reliquias/*`. O save passa a conferir as relíquias (id conhecido e nível até o máximo) e os slots do Baú. O formato do save não mudou.
- Status: registra o merge do #42.

## [0.3.12] - 2026-12-19 — Conversão da pontuação em prestígio
Fase 3, Bloco 3, etapa 2 de 4.
- **Prestígio ao fechar a run:** ao começar uma nova partida, a pontuação da run que acabou vira Pontos de Prestígio (⌊√(pontuação ÷ 50)⌋) e soma ao saldo, que fica entre as runs. Vale para a derrota e para "Nova partida" no meio da run (Luca, 2026-12-19). Run sem nada jogado não conta. O hard reset continua apagando tudo.
- **Tela de derrota:** mostra o prestígio ganho e o saldo antes e depois.
- **Menu inicial:** mostra o saldo de PP; a confirmação de "Nova partida" diz quantos PP a partida atual vira.
- Status: registra o merge do #41.

## [0.3.11] - 2026-12-19 — Pontuação da run e indicador de prestígio
Fase 3, Bloco 3, etapa 1 de 4 (aprovado por Luca em 2026-12-19). As runs já não tinham limite de noites e seguem acabando só quando o HP da taverna chega a 0.
- **Pontuação nova:** noites × 100 + inimigos × 10 + ouro total ÷ 10 + **chefes derrotados × 150** + **níveis somados da equipe no fim × 10**. A tela de derrota mostra as duas linhas novas e a fórmula atualizada.
- **Prestígio:** fórmula em `src/data/balance/run.ts` (`PRESTIGE`): Pontos de Prestígio = ⌊√(pontuação ÷ 50)⌋. A conversão no fim da run entra na v0.3.12.
- **Indicador discreto** na barra de cima: pontuação atual e prestígio estimado se a run acabasse agora. Componente novo `RunProgressBadge`; seletor `selectRunProgress`.
- Estatística nova `bossesDefeated`. Ícone novo `basicos/prestigio`. Save `schemaVersion` 23 (chefes derrotados começam em 0).
- Status: registra o merge do #40 (Bloco 2 concluído) e o ok do Luca às regras de equipar.

## [0.3.10] - 2026-12-14 — Equipamentos (c): equipar heróis
Fase 3, Bloco 2, etapa (c) dos equipamentos. Fecha o Bloco 2.
- **Slots no herói:** Arma, Armadura e Acessório. Qualquer classe usa qualquer item (por enquanto).
- **Painel de equipar** (botão "Equipar (n/3)" em cada herói da equipe, no Balcão): mostra o que está em cada slot e os itens do estoque que servem nele. Equipar e tirar só de Dia; trocar devolve o item antigo ao mesmo lugar do estoque; tirar precisa de um slot livre. Painel novo `EquipmentPanel`; ações `equipItem` e `unequipItem`; seletor `selectHeroEquipment`.
- **Ficha de stats:** a linha "Itens equipados" passa a contar. O bônus é fixo e entra depois da raridade do herói: (base × Potencial × raridade + itens) × (1 + % de nível e talentos).
- **Dispensar** devolve os itens ao estoque; o que não couber se perde (conta em itens perdidos).
- Ícone novo `basicos/equipamento`. Save `schemaVersion` 22 (heróis com os 3 slots vazios).
- Status: registra o merge do #39.

## [0.3.9] - 2026-12-14 — Equipamentos (b): Despensa
Fase 3, Bloco 2, etapa (b) dos equipamentos.
- **Despensa:** melhoria nova da taverna, +4 slots no estoque por nível (Luca, 2026-12-14). Valores iniciais: 3 níveis, custo base 40g (×1,6 por nível, como as outras). O estoque passa de 20 até 32 slots.
- Descarte: equipamentos e pilhas já saem do estoque pelo ✕ (só some; venda fica para o futuro).
- Ícone novo `upgrades/despensa`. Save `schemaVersion` 21 (Despensa no nível 0; o tamanho do estoque é conferido contra a Despensa).
- Status: registra o merge do #38.

## [0.3.8] - 2026-12-14 — Equipamentos (a): dados e drops
Fase 3, Bloco 2, etapa (a) dos equipamentos (decisões do Luca em 2026-12-14; números finais no Bloco 6).
- **Equipamentos:** Espada (Arma, ATQ), Armadura (DEF e HP) e Amuleto (Acessório, HP), em `src/data/equipment.ts`. Bônus = base × raridade (1 / 1,5 / 2 / 3) × (1 + 10% por nível acima do 1). Base no nível 1 Comum: Espada +2 ATQ; Armadura +2 DEF e +10 HP; Amuleto +15 HP. Sem regra fixa de 1 atributo por slot.
- **Drop no combate:** chance = 2% × custo do inimigo (Esqueleto 2%, Zumbi 4%, Necromante 6%); o Lich sempre dropa. Raridade = a do inimigo; nível = a noite. O combate não dropa mais ingrediente. Regras em `src/core/equipment/`.
- **Estoque:** equipamento ocupa 1 slot sozinho (não empilha), mostra slot, nível e bônus e pode ser descartado (✕). Com o estoque cheio, o drop se perde. O relatório da noite conta "equipamento(s)".
- Ainda não dá para equipar: isso vem na etapa (c), depois do estoque/Despensa da etapa (b).
- Ícones novos: `equipamentos/espada`, `equipamentos/armadura`, `equipamentos/amuleto`.
- Save `schemaVersion` 20 (itens com nível no estoque).
- Status: registra o merge do #37.

## [0.3.7] - 2026-12-14 — Ferramentas de teste
Fase 3, Bloco 2 (QoL para testes, aprovado por Luca).
- **Painel de debug** (só com `?debug=1` no endereço, ex.: `.../ProjectHearth/?debug=1`): velocidade 1x/2x/4x/10x, +100 de ouro, liberar todas as receitas, pular para a noite N (vai para o Dia antes dela; as noites anteriores contam como vencidas, com as receitas liberadas e a onda da noite N; heróis não ganham XP) e nova partida com uma semente escolhida. Painel novo `DebugPanel`; ações `debugAddGold`, `debugUnlockRecipes`, `debugJumpToNight` em `src/core/actions/debug.ts`; `engine.setSpeed`.
- **Semente da run:** o estado guarda a semente com que a partida começou (`runSeed`); a mesma semente repete o mesmo começo. Save `schemaVersion` 19 (saves antigos usam a semente atual do RNG).
- **Copiar relatório** (painel Save): copia versão, data, semente, Dia/noites/ouro/HP, equipe e o save exportado, para colar quando achar um bug.
- **Balcão:** a chance de cada classe agora lista os pratos de que ela gosta e se cada um está no cardápio, fora dele ou com a receita ainda não aprendida; o herói esperando mostra os mesmos pratos.
- Ícones novos: `basicos/debug`, `basicos/relatorio`, `basicos/velocidade`.
- Status: registra o merge do #36.

## [0.3.6] - 2026-12-14 — Início do Bloco 2: ajustes de teste, Colinas e ícones
Fase 3, Bloco 2, etapa 1 (ajustes pedidos por Luca antes dos equipamentos).
- **Ícones:** os SVGs passam a ser embutidos no jogo no build (`src/ui/iconSources.ts`) em vez de baixados um a um por URL (máscara CSS). Some o caso de ícone vazio por falha/atraso de download ou endereço base. Ícone com nome inexistente vira um quadrado tracejado, com aviso no console em dev, e um teste novo (`src/ui/icons.test.ts`) falha se a UI pedir um ícone que não existe.
- **Colinas:** nova área de coleta. O Coletor da Floresta traz Ervas, Frutas e Cevada; o das Colinas traz Ervas Finas e Especiarias. O Caçador traz Carne nas duas. Ícone novo `areas/colinas`.
- **Coleta mais lenta:** cada ação de Caçador/Coletor dura 6–8s (era 5–7s), para o estoque não lotar tão cedo.
- **Heróis pelo cardápio:** o peso de classe por tag do cardápio volta a 3 (valor da v0.2.3; estava 1,5 desde a v0.2.9), então aparecem mais heróis das classes que gostam dos pratos servidos.
- Texto do topo: "Greybox da Fase 3".
- Cronograma da Fase 3: Bloco 5 vira "Rework dos vilões" e o rebalanceamento passa a ser o Bloco 6.
- Status: registra o merge do #35 (Bloco 1 concluído).

## [0.3.5] - 2026-12-13 — Árvore de talentos
Fase 3, Bloco 1, etapa 4 (proposta aprovada por Luca; números finais no rebalanceamento).
- **Árvore de talentos:** cada classe tem 2 caminhos (Bárbaro: Fúria e Berserker; Druída: Urso e Tigre; Sacerdote: Luz e Sombra; Paladino: Proteção e Retribuição), cada um com 3 fileiras: 2 talentos abertos, 2 que abrem com 2 pontos no caminho e 1 talento final que abre com 4. São 40 talentos ao todo, em `src/data/talents.ts` (#35).
- **Pontos:** 1 ponto a cada 3 níveis (níveis 3, 6, 9...). Aprender só de Dia. "Refazer talentos" devolve todos os pontos por 20 de ouro × pontos gastos. Os talentos zeram com a run, junto com o nível (#35).
- **Efeitos:** talentos de stat entram na ficha como "Talentos"; talentos de habilidade trocam os números da habilidade da classe; e há gatilhos novos no combate: roubo de vida, dano extra contra inimigo com pouca vida ou sangrando, golpe em dois inimigos, ataque que cresce com a vida perdida, redução de dano, Imortal (cai uma vez por noite e fica com 1 de vida e 3s sem dano), forma fixa e Rugido do Druída, cura em todos, Drenar, Pacto Sombrio, Definhar, Forma de Sombra, Muralha Viva, escudo que cura, Espinhos, Martelo da Justiça, Zelo e Vingador. Regras em `src/core/talents/` e `src/core/combat/` (#35).
- **UI:** botão "Talentos" em cada herói da Equipe de defesa (destacado com os pontos livres) abre a árvore, um painel novo (`TalentPanel`). Ícones novos: os 40 talentos em `talentos/` e `basicos/talentos` (#35).
- **Código:** o combate foi dividido em `context.ts`, `hits.ts` e `heroActs.ts` para não passar de 400 linhas (#35).
- Save `schemaVersion` 18 com migração: heróis sem talentos e combatentes de uma noite em andamento sem efeitos de talento (#35).
- Status: registra o merge do #34 e a decisão da árvore de talentos.

## [0.3.4] - 2026-12-13 — Ficha de stats do herói
Fase 3, Bloco 1, etapa 3.
- **Ficha do herói:** botão "Ficha" em cada herói da aba Balcão (visitantes e equipe) abre a ficha de stats. Para HP, Ataque, Defesa e Velocidade, ela mostra quanto cada fonte soma, na ordem do cálculo: base da classe, Potencial, raridade, nível, itens equipados, relíquias e fome/efeitos, com o % de cada uma. Itens e relíquias aparecem como "em breve" (Blocos 2 e 3); Potencial e raridade não se aplicam à velocidade. Fecha com o botão, clicando fora ou com Esc (#34).
- Seletor novo `selectHeroSheet` (`src/core/selectors/heroSheet.ts`) e painel novo `HeroStatsPanel`; nomes dos stats em `HERO_STAT_NAMES` (`src/data/heroes.ts`). Ícone novo `basicos/ficha` (#34).
- Status: registra o merge do #33 e a decisão sobre a cura do Sacerdote.

## [0.3.3] - 2026-12-13 — Herói que chega tarde pernoita
Ajuste pedido por Luca: o herói da última chance do dia (55s) nunca dava tempo de ser recrutado.
- **Pernoite:** herói que chega com menos tempo até a noite do que atendimento + refeição (hoje 3s + 5s) pernoita na taverna. De noite ele não vai embora, pode pegar um prato, ser atendido, comer e pagar, mas não pode ser recrutado. Ao amanhecer, se ainda estava sendo atendido ou comendo, paga o prato; depois volta a esperar um prato com a espera normal (20s) e precisa comer de novo para ser recrutado (#33).
- **UI:** selo "Pernoitando" no cartão do herói e, de noite, o aviso "Recrutável amanhã, depois de comer de novo", com o botão de recrutar desligado (#33).
- Save `schemaVersion` 17 com migração: nenhum visitante está pernoitando (#33).
- Status: registra o merge do #32.

## [0.3.2] - 2026-12-13 — Potencial dos heróis
Fase 3, Bloco 1, etapa 2 (curva aprovada por Luca; números finais no rebalanceamento).
- **Potencial:** todo herói que aparece para recrutar (inclusive o garantido do Dia 1) sorteia um Potencial para HP, ATQ e DEF, entre −45% e +45% da base da classe. Metade das vezes sai negativo, uniforme; na outra metade sai positivo com o topo raro (45% × sorteio³: passa de +20% em ~12% dos stats e de +40% em ~2%). Velocidade não tem Potencial. Entra antes da raridade no cálculo e fica fixo na run. Config em `POTENTIAL` (`src/data/balance/heroes.ts`), regras em `src/core/heroes/potential.ts` (#32).
- **Nota do Potencial:** o cartão do herói (visitantes e equipe) mostra "Potencial N%", a média dos 3 stats numa escala de 0% (−45% em tudo) a 100% (+45% em tudo), com 50% = neutro. Ícone novo `status/potencial` (#32).
- Heróis de saves antigos continuam neutros (50%). Sem mudança no save.
- Status: registra o merge do #31.

## [0.3.1] - 2026-12-13 — XP e leveling dos heróis
Fase 3, Bloco 1, etapa 1 (decisões aprovadas por Luca; números finais no rebalanceamento).
- **XP:** cada inimigo derrotado dá XP (Esqueleto 10, Zumbi 20, Necromante 30, Lich 100; invocados não dão), definido em `src/data/enemies.ts`. Todo herói que começou a noite recebe o XP inteiro, mesmo se cair (#31).
- **Nível:** sobe no amanhecer; ir do nível L ao L+1 custa 20 × L de XP. Cada nível acima do 1 dá +8% de HP, ATQ e DEF (fonte "nível" no cálculo de stats; velocidade não muda). Configuração em `LEVELING` (`src/data/balance/heroes.ts`) e regras em `src/core/heroes/leveling.ts` (#31).
- **UI:** o cartão do herói mostra o nível, a Equipe de defesa mostra a barra de XP e o relatório da noite mostra o XP ganho e quem subiu de nível. Ícones novos `status/nivel` e `status/experiencia` (#31).
- Save `schemaVersion` 16 com migração: XP zerado na noite em andamento e no último relatório (#31).
- Status: registra o merge do #30.

## [0.3.0] - 2026-12-13 — Preparação da Fase 3
Base estrutural para a Fase 3 (roguelike, meta-progressão e offline), em 3 PRs aprovados por Luca.
- Preparação da Fase 3 (A): `core/heroes/`, `core/actions/` e `data/balance/` divididos por assunto e `data/simulation.ts` monta a configuração da simulação. Sem mudança de comportamento; a versão sobe para 0.3.0 no PR C (#28).
- Preparação da Fase 3 (B): stats dos heróis calculados em etapas (Potencial → raridade → fontes → multiplicadores finais) em `src/core/stats/`, com detalhamento por fonte para a futura tela de stats. Regras por stat em `HERO_STAT_RULES` (velocidade fora do Potencial e da raridade). Herói ganha Potencial, nível e XP (neutros) e não grava mais a raridade como modificador; save v14 com migração. Única mudança de jogo: a fome passa a tirar 50% do ataque final (antes somava com a raridade; um Épico com fome perdia só 1/3) (#29).
- Preparação da Fase 3 (C): fronteira run/meta. `GameState.meta` guarda o que sobrevive ao fim da run (Pontos de Prestígio, relíquias e recordes: runs, melhor pontuação, mais noites), ainda sem conversão nem catálogo (Bloco 3). "Nova partida" (tela de derrota e menu) recomeça a run e mantém o meta, registrando os recordes; "Resetar" no painel de save apaga tudo, inclusive o meta. A fórmula de pontuação saiu do seletor para `src/core/score.ts` com os pesos em `src/data/balance/run.ts` (mesmos valores). Save v15 com migração (#30).

## [0.2.12] - 2026-12-12 — Ajustes pré-aceite pt.2
Atualização da parte idle aprovada por Luca.
- **Bebidas:** ingrediente novo Cevada (comum, tag Maltado), trazido pelo Coletor da Floresta quando a Cerveja é conhecida. Bebida nova Cerveja: 2 Cevada comum, 4g recomendado, 3–5s de preparo, liberada ao sobreviver à noite 1. A Cozinha ganha uma fila de bebidas separada (5 lugares, 1 por vez) e a seção "Receitas: bebidas"; o Cardápio vira duas seções: Pratos (2 slots + upgrade) e Bebidas (1 slot). Com prato e bebida disponíveis, o cliente pede só prato (45%), só bebida (30%) ou os dois (25%); a chance de entrar é a média das chances dos itens. Heróis continuam pedindo só pratos. Cada item vendido conta 1 de reputação (#25).
- **Fluxo de clientes pela reputação:** o intervalo entre clientes é 15s ÷ (1 + 2% × vendas), com mínimo de 5s (antes, 8s fixos). O painel Reputação mostra o intervalo atual (#25).
- **Lotação:** a taverna tem 3 lugares, ocupados por clientes e heróis que esperam, são atendidos ou comem; herói pronto para recrutar libera o lugar. Lotada, o cliente vai embora (conta como "lotado") e a chance de herói daquela vez se perde (o herói garantido tenta de novo). Upgrade novo Salão: +1 lugar por nível, 3 níveis, base 45g. Painel novo Salão na aba Taverna (#25).
- **Garçom vira gerador:** cada pessoa (cliente ou herói) passa por 3s de atendimento antes de começar a comer, por ordem de chegada. O taverneiro é 1 atendente grátis e cada Garçom contratado soma 1 (20g, ×1,5 por contratação). O upgrade antigo Garçom saiu: no save, cada nível vira 1 Garçom contratado. Painel novo Garçons na aba Taverna (#25).
- **Cozinha:** fila de pratos com 10 lugares (era 20). Upgrade novo Linhas de produção: +1 prato preparado ao mesmo tempo, 2 níveis, base 60g (×1,6). Fogão e Linhas valem só para pratos (#25).
- **Botão Menu na barra do topo:** saiu do rodapé e foi para a barra fixa, ao lado de Pausar e Pular (#25).
- Save `schemaVersion` 13 com migração: clientes que estavam comendo seguem comendo, fila de bebidas e cardápio de bebidas vazios, Garçom → Garçons, Linhas e Salão no nível 0 (#25).
- Ícones novos: `ingredientes/cevada`, `bebidas/cerveja`, `tags/maltado`, `upgrades/linhas`, `upgrades/salao`, `basicos/bebidas`, `basicos/lotacao`. Saiu `upgrades/garcom_agil` (#25).
- Status: registra o merge do #24.

## [0.2.11] - 2026-12-11 — Ajustes pré-aceite da Fase 2
Pontos do Luca antes do aceite.
- **Coleta:** o "Traz:" de cada Caçador/Coletor lista só os ingredientes que ele pode trazer agora, ou seja, os usados pelas receitas conhecidas (regra `COLLECTION.onlyKnownRecipeIngredients` da v0.2.9). Se a regra for desligada, volta a listar tudo da área. A lista e a coleta usam a mesma função (`collectableOutputs` em `generators.ts`) (#24).
- **Zumbi, habilidade Provocar:** a cada 3 ações, no lugar do ataque, o Zumbi vai para a 1ª posição da fila (os heróis batem sempre no primeiro inimigo) e recebe 15% menos dano dos golpes por 6s. Provocar de novo renova o tempo, sem acumular; com dois Zumbis, o último a provocar fica na frente. O sangramento que já corre não muda. O painel de combate mostra o efeito com o tempo restante (#24).
- **Necromante protegido:** se entrar sem nenhum outro inimigo vivo em campo, chega com um Esqueleto invocado na frente (sem ouro nem drop), para ter tempo de erguer mais mortos. Com outro inimigo em campo, entra normal no fim da fila (`escortWhenAlone` em `enemies.ts`) (#24).
- **Ordem da equipe e prioridade de tank:** na Equipe de defesa (aba Balcão), botões ↑ e ↓ em cada herói reordenam a equipe, só de Dia; a ordem vale na próxima noite. O tank passa a ser o 1º Paladino ou Druída vivo na ordem (antes, o Paladino tinha prioridade fixa e todos os Paladinos atraíam os ataques). Só ele atrai; se cair, o próximo da lista assume. Paladino que não é o tank ataca normal; os outros Druídas seguem Tigre/Urso defensivo. Sem tank de pé, os inimigos batem em quem está mais acima. O card do tank mostra "Tank". Herói recrutado entra no fim (#24).
- Save `schemaVersion` 12 com migração: combatentes de uma noite em andamento ganham `taunt: null` (#24).
- Ícone novo: `habilidades/provocar` (#24).

## [0.2.10] - 2026-12-11 — Menu inicial e transições Dia/Noite
Proposta aprovada por Luca, com o tempo parado durante a transição.
- **Menu inicial:** o jogo abre num menu com Continuar (só aparece com uma partida em andamento e mostra o dia), Nova partida (pede um segundo clique se for apagar uma partida em andamento) e Importar save. O tempo de jogo fica parado enquanto o menu está aberto. Botão Menu no rodapé, ao lado do Save (#23).
- **Transições Dia/Noite:** na virada de fase aparece um aviso em tela cheia por 1,5s, com escurecimento suave: "Noite N / Os inimigos se aproximam" e "Amanhece / Dia N". O tempo de jogo fica parado durante o aviso, e o resto do tick que passou da virada é descartado, para ser justo com o jogador. Vale também para Pular para a Noite/Dia (`LOOP.transitionSeconds`) (#23).
- **Tema da noite:** enquanto dura a noite, o fundo da interface fica num tom azulado mais escuro (#23).
- **Tela de derrota:** ganhou "Voltar ao menu", além de "Nova partida" (#23).
- Core: o engine saiu de `loop.ts` para `src/core/engine.ts` e ganhou `setHold` (pausas da UI); `step`/`advance` aceitam `stopAtPhaseChange`; `isPhaseAdvance` em `clock.ts`; seletores `selectStartMenu` e `selectPhaseTransition`. Save sem mudança de formato (#23).
- Ícones novos: `basicos/menu`, `basicos/nova_partida` e `basicos/importar` (#23).
- Status: registra o merge do #21 e o PR #22 (nomes dos heróis, do Luca).

## [0.2.9] - 2026-12-11 — Ajustes de QoL e Longevidade
Ajustes aprovados por Luca a partir do playtest com bot (240 partidas na v0.2.8).
- **Noite acaba quando a onda cai:** assim que o último inimigo cai, o Dia começa na hora. A Noite tem teto de 45s (antes, 30s fixos; 45s escolhido pelo Luca depois do playtest, contra 90s e 60s). Desligável com `COMBAT.endNightWhenWaveCleared` (#21).
- **Reputação:** painel novo na aba Taverna que conta as vendas feitas (clientes e heróis que pagaram pelo prato). Por enquanto não tem efeito; ele entra depois (#21).
- **Escolha do prato:** o cliente sorteia o prato com peso pelo preço recomendado (antes, todos com o mesmo peso). Um prato barato no cardápio puxa menos a renda para baixo (#21).
- **Nova fórmula de preço:** chance de entrar = 60% × e^−(fator − 1), limitada a 5–95%. O ouro por cliente agora é máximo no preço recomendado (antes, 80% sempre rendia mais). A fórmula antiga continua disponível como regra (`kind: 'power'`). Escolha e chance são regras com `kind`, prontas para estilos de clientes diferentes no futuro (#21).
- **Receitas mais tarde:** Salada na noite 2, Carne Cozida Fina na 4 e Filé à Especiarias na 7 (antes, 1, 2 e 5) (#21).
- **Coleta só do que serve:** Caçador e Coletor só trazem ingredientes (e raridades) que alguma receita conhecida usa. Desligável com `COLLECTION.onlyKnownRecipeIngredients` (#21).
- **Bônus de tag dos heróis de 3 para 1,5:** a classe que gosta dos pratos do cardápio ainda vem mais, mas com menos força (#21).
- **Primeiro chefe na noite 7**, a mesma que libera a última receita; depois a cada 5 noites (12, 17...). Antes: noites 5, 10, 15 (`COMBAT.firstBossNight`) (#21).
- **Registro de combate:** dano, cura, reviver, escudo, Regeneração e golpes na taverna aparecem com no máximo 1 casa decimal, arredondados para o mais próximo (antes, uma cura podia aparecer como `20.00000007`). O registro usa o mesmo formatador do resto da UI, agora em `src/core/selectors/number.ts` (#21).
- Save `schemaVersion` 11 com migração: a reputação começa com as vendas a clientes já registradas (#21).

## [0.2.8] - 2026-12-11 — Qualidade de código
Nada muda nas regras do jogo: a mesma semente dá exatamente a mesma partida de antes.
- **Desempenho da UI:** só a aba aberta calcula os dados dela a cada tick (antes, todas as abas calculavam 10 vezes por segundo). Cada linha do registro de combate vira texto uma vez só (#20).
- **Combate:** o registro só é copiado quando ganha linha nova (#20).
- **Organização:** `combat.ts`, `selectors.ts` e `save.ts` viraram pastas com um arquivo por assunto; as habilidades dos heróis são funções separadas; os eventos do Dia/Noite ficam numa lista com um tratador por tipo (#20).
- **Save validado com zod:** a validação manual e as cópias campo a campo deram lugar a um schema. O formato do save não mudou (#20).
- **Regeneração:** o registro mostra a duração vinda dos dados (antes, "10s" fixo no texto) (#20).
- **Limites de segurança** dos laços da simulação avisam no console quando são atingidos (antes, paravam em silêncio) (#20).
- **Lint e formatação:** `npm run lint` (oxlint) e `npm run format` (Prettier); o deploy roda os dois antes dos testes, e um workflow de CI checa lint, formatação, tipos e testes em todo PR (#20).
- A troca automática para a aba Taverna ao anoitecer não usa mais efeito do React (sem render extra) (#20).

## [0.2.7] - 2026-12-11 — Fase 2: refeição do recrutamento, aba Coleta, rolagem de combate
- **Upkeep da 1ª noite:** o prato que o herói comeu como visitante paga o upkeep (prato e ouro) da primeira noite depois de recrutado. Antes, ele precisava de outro prato da sua tag no estoque e podia lutar com fome logo na 1ª noite. Das noites seguintes em diante, vale a regra normal (#19).
- O painel da equipe mostra "Comeu na visita: a 1ª noite já está paga" e não conta esse herói no upkeep previsto (#19).
- **Aba Coleta:** a Equipe de coleta saiu da Cozinha e ganhou aba própria (Taverna, Cozinha, Coleta, Balcão, Melhorias) (#19).
- **Áreas de coleta:** cada Caçador e Coletor trabalha numa área escolhida no seu próprio dropdown; "Enviar todos para…" muda todos de uma vez e define onde começam os novos contratados. Por enquanto só a **Floresta**, que traz o mesmo de antes (Caçador: Carne; Coletor: Ervas, Ervas Finas, Especiarias e Frutas). Áreas novas entram em `src/data/areas.ts` (#19).
- **Coleta mais lenta:** cada ação de Caçador e Coletor dura 5–7s (antes 3–6s) (#19).
- **Rolagem de combate ±15%:** cada golpe e habilidade de dano (heróis e inimigos), cada cura/reviver, o Escudo Sagrado e a Regeneração variam entre 85% e 115% do valor base, antes da defesa. A média não muda. A UI mostra a faixa de ataque (ex.: ATQ 14 → 12–16) (#19).
- **Registro de combate da noite inteira**, numa caixa com rolagem que acompanha as linhas novas (#19).
- **Ícones novos:** aba Coleta e Floresta (#19).
- Save `schemaVersion` 10 com migração: heróis já na equipe seguem a regra normal e toda a equipe de coleta começa na Floresta (#19).
- **Números na UI:** tempos, stats, preços e custos aparecem com no máximo 1 casa decimal, arredondados para o mais próximo (antes, upgrades de tempo mostravam coisas como 2,5500000001s) (#19).

## [0.2.6] - 2026-12-11 — Fase 2: melhorias pós-Bloco 5
- **Raridades 60/25/10/5%** na coleta e nos heróis (épico mais raro). Filé à Especiarias só depois da noite 5, o primeiro chefe (#18).
- **UI em abas:** barra fixa no topo com fase, tempo, pausa, pular e ouro; abas Taverna, Cozinha, Balcão e Melhorias; Save no rodapé. Ao anoitecer, a aba Taverna (combate) abre sozinha (#18).
- **Druídas:** só um Urso tanque atrai ataques (quando não há Paladino de pé); outros Druídas abaixo de 40% viram Urso defensivo (+50% DEF); os demais lutam como Tigre (#18).
- **Habilidades do Druída:** Urso usa Regeneração (1% do HP máximo por segundo por 10s); Tigre usa Garras (ataque + sangramento de 50% do dano em 5s). Carga a cada 4 ações (#18).
- **Pular para o Dia:** à noite, com a onda toda derrotada, o amanhecer vem na hora (#18).
- **Ícones na UI:** os SVGs de `public/icons/` (#13) aparecem nas abas, ouro, itens, pratos, classes, inimigos e habilidades, pelo componente `Icon`. Ícones novos: abas Balcão/Melhorias, pausar/continuar, pular, salvar, Regeneração, Garras e sangramento (#18).
- Save `schemaVersion` 8 com migração: o progresso da v0.2.5 é mantido (#18).

## [0.2.5] - 2026-12-11 — Fase 2, Bloco 5: upgrades, reparo e derrota
- **Melhorias da taverna:** Muralhas (+100 HP máximo), Reforço (−10% de dano na taverna), Cardápio (+1 slot), Fogão (−15% no preparo) e Garçom (refeições 20% mais rápidas), compradas de Dia com custo crescente (#17).
- **Reparo:** botões "Reparar 25%" e "Reparar tudo", de Dia; o preço por HP sobe com o estrago (#17).
- **Penalidade por dano:** com a taverna danificada, vendas e chance de herói caem até −50% (#17).
- **Tela de derrota:** noites, inimigos, ouro ganho na partida, clientes e heróis recrutados, pontuação e "Nova partida" (#17).
- **Ícones novos:** melhorias, reparar e pontuação (#17).
- Save `schemaVersion` 7 com migração: o progresso da v0.2.4 é mantido (#17).

## [0.2.4] - 2026-12-11 — Fase 2, Bloco 4: combate noturno
- **Combate automático à noite:** a equipe viva enfrenta a onda da noite, ação a ação (barra de ação por velocidade). Dano = ataque × 30/(30+defesa) (#16).
- **Habilidades:** Bárbaro Golpe Brutal, Paladino Escudo Sagrado (e provoca), Sacerdote Luz Restauradora (cura ou revive no combate), Druída alterna sozinho entre Urso e Tigre (#16).
- **Inimigos:** Esqueleto, Zumbi, Necromante (invoca Esqueletos) e Lich (chefe nas noites 5, 10...). A onda cresce e escala a cada noite e é mostrada durante o Dia (#16).
- **HP da taverna (400):** golpe em herói vaza 30/(30+defesa) do dano; sem heróis de pé, a taverna leva o golpe inteiro. HP 0 = derrota (aviso simples; tela completa no Bloco 5) (#16).
- **Morte e recompensas:** herói caído fica caído até reviver com ouro de Dia; inimigos dão ouro e às vezes ingredientes; vencer a noite dá ouro extra; relatório da noite no amanhecer (#16).
- **Receitas por marco:** partida nova começa só com o Bife Temperado; as outras chegam ao sobreviver às noites 1, 2 e 3 (#16).
- **Ícones novos:** habilidades, escudo, reviver e derrota em `public/icons/` (#16).
- Save `schemaVersion` 6 com migração: o progresso da v0.2.3 é mantido (#16).

## [0.2.3] - 2026-12-11 — Fase 2, Bloco 3: heróis
- Classes Bárbaro, Druída, Sacerdote e Paladino, com stats base e raridade. Stats finais = base + modificadores (raridade, fome; raças e equipamentos depois) (#14).
- Heróis aparecem de Dia (chances aos 15s, 35s e 55s). As tags dos pratos prontos no cardápio aumentam a chance das classes que gostam delas; o painel mostra as chances atuais (#14).
- O herói espera um prato que goste, come, paga e fica disponível para recrutar até a noite. A primeira chance da partida traz um Druída garantido, que gosta do Bife Temperado (#14).
- Equipe de até 4 heróis, com taxa de recrutamento por raridade e opção de dispensar (#14).
- Upkeep na virada para a noite: 1 prato com a tag do herói e ouro de manutenção por raridade; sem isso, o herói fica com fome (−50% de ataque) naquela noite (#14).
- Save `schemaVersion` 5 com migração: o progresso da v0.2.2 é mantido (#14).

## [0.2.2] - 2026-12-11 — Cozinha e coleta
- **Tempo de preparo:** pedir um prato consome os ingredientes e põe o pedido na fila da cozinha ("No fogo"). Comum 3–5s, incomum 6–9s, raro 10–15s, épico 16–24s. A cozinha trabalha também à noite e tem um multiplicador de tempo pronto para upgrades futuros. Pedidos podem ser cancelados, devolvendo os ingredientes (#12).
- **Lotes 5x e 10x:** os botões aparecem só quando há ingredientes para o lote todo (#12).
- **Cardápio:** só aceita pratos prontos no estoque; um prato que já está no cardápio fica lá quando o estoque zera (#12).
- **Escassez na coleta:** dentro da raridade sorteada, ingredientes de pratos mais caros saem menos. O peso vem do preço dos pratos e se ajusta sozinho quando entram ingredientes e receitas novos (#12).
- Save `schemaVersion` 4 com migração: o progresso da v0.2.1 é mantido (#12).
- Os blocos seguintes da Fase 2 passam a ser v0.2.3 (heróis), v0.2.4 (combate) e v0.2.5 (upgrades e derrota).

## [0.2.1] - 2026-12-11 — Fase 2, Bloco 2: receitas, cardápio e clientes
- Receitas Bife Temperado, Carne Cozida Fina, Filé à Especiarias e Salada de Frutas, todas conhecidas desde o início por enquanto (#11).
- Cozinha: prepara pratos na hora, consumindo ingredientes do estoque; os pratos ocupam o mesmo estoque (pilhas de 10). A raridade do Filé segue a da Carne e a da Salada segue a das Frutas (#11).
- Cardápio de 2 slots com preço ajustável (50% a 200% do recomendado) e chance de entrada exibida (#11).
- Clientes: 1 passa a cada 8s de Dia, entra com chance 60% × (recomendado/escolhido)², limitada a 5–95%, come 5s e paga em ouro. Primeira fonte de ouro do jogo (#11).
- Save `schemaVersion` 3 com migração: o progresso da v0.2.0 é mantido (#11).

## [0.2.0] - 2026-12-11 — Fase 2, Bloco 1: raridades, ciclo, estoque e coleta
- **Save novo (`schemaVersion` 2):** saves da Fase 1 são descartados sem aviso e o jogo começa do zero (#10).
- Raridades Comum, Incomum, Raro e Épico; catálogo de ingredientes (Carne, Ervas, Ervas Finas, Especiarias, Frutas) com tags terroso/picante/salgado/doce (#10).
- Ciclo de 60s de Dia e 30s de Noite. O Dia 1 começa pausado; botões Pausar/Continuar e Pular para a Noite (#10).
- Estoque de 20 slots com pilhas de até 10 do mesmo item e raridade; descarte de 1 unidade ou da pilha; com estoque cheio o item se perde (#10).
- Caçador (Carne) e Coletor (plantas) contratados com ouro e custo crescente; cada unidade coleta em paralelo a cada 3–6s, com raridade 50/25/15/10%. A 1ª entrega garante Carne Comum e Ervas (#10).
- Garçom removido como gerador (sem conversão automática em ouro). Nesta versão ainda não há fonte de ouro: a venda a clientes chega no Bloco 2 (#10).
- RNG determinístico e salvo no estado, para testes reproduzíveis (#10).
- Antes desta versão: deploy automático no GitHub Pages (#8) e Fase 1 concluída (#9).

## [0.1.1] - 2026-12-10 — UI greybox da Fase 1
- Tela única com ouro e ingredientes, Caçadores e Garçons (quantidade, próximo custo e botão de compra desabilitado sem ouro) (#7).
- Indicador de Dia/Noite com número do dia, segundos restantes e barra de progresso; o painel muda de cor na troca de fase (#7).
- Botões de Salvar agora, Exportar/Importar (Base64) e Hard reset com confirmação (#7).
- Save também ao fechar/recarregar a página (`beforeunload`/`pagehide`) (#7).
- Seletores no core (`selectGenerators`, `selectClock`) para a UI não fazer contas (#7).

## [0.1.0] - 2026-12-10 — Core da Fase 1
Ponto de restauração antes da UI.
- Scaffold Vite + React + TypeScript + Tailwind + Vitest e interfaces do core (#1).
- Balanceamento: Garçom 10g, ouro inicial 20g (#2).
- Motor do core: loop por deltaTime, relógio Dia/Noite, geradores, ações, save/export (#3).
- Status do projeto em `status.json` e `STATUS.md` (#4, #5).
- Versionamento: `CHANGELOG.md`, versão no `package.json` e tag automática.

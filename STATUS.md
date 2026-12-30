# Status do Projeto Hearth

> Versão legível de [`status.json`](status.json), que é a fonte de verdade para ferramentas e LLMs.
> Atualize os dois arquivos juntos sempre que um PR for mergeado ou uma decisão mudar.

**Atualizado em:** 2026-12-30
**Fase atual:** 3, Roguelike, Meta-Progressão e Offline (em andamento; Fase 2 concluída em 2026-12-12 com aceite de Luca na v0.2.12; Fase 1 concluída em 2026-12-10)
**Próximo passo:** Bloco 5 da Fase 3 (rework dos vilões) concluído em 2026-12-25 (v0.3.15 a v0.3.20, #45 e #48–#51). A v0.3.21 corrige achados das auditorias da v0.3.20 e troca o preço dos pratos de % para ouro (#52). A v0.3.22 corrige os achados 1 e 2 da auditoria semanal (#53) e a v0.3.31, os achados 3 a 9 (#62). Bloco 6 (rebalanceamento) iniciado em 2026-12-26 em 7 PRs: relíquias (v0.3.23, #54), estrutura B1/B4/B5 (v0.3.24, #55), crescimento do herói (v0.3.25, #56), Força e Constituição (v0.3.26, #57), curva da noite (v0.3.27, #58), reputação/demanda/preço (v0.3.28, #59), nível de itens e melhorias (v0.3.29, #60), conferência final (v0.3.30, #61). Depois: eventos, conteúdo novo e Bloco 4 (offline)
**Versão:** 0.3.31 (tag `v0.3.31` criada no merge do #62, histórico em [`CHANGELOG.md`](CHANGELOG.md))
**Jogar no navegador:** https://lucacoelho-rgb.github.io/ProjectHearth/ (atualizado a cada merge na `main`)

## Objetivo da Fase 3
Especificação em `PHASE_3_SPEC.md` (arquivos do projeto). Começou por uma preparação estrutural do core em 3 PRs pequenos (v0.3.0).

| Bloco | Conteúdo | Status |
|---|---|---|
| 1 | Leveling, Potencial, ficha de stats e talentos | Concluído |
| 2 | Drops de combate, equipamentos e estoque | Concluído |
| 3 | Runs, pontuação, prestígio e relíquias | Concluído |
| 4 | Progresso offline e automações temporárias | A fazer |
| 5 | Rework dos vilões: talentos de vilão pelo nº de noites, Potencial e equipamentos para inimigos com teto que cresce com as noites | Concluído |
| 6 | Rebalanceamento geral (fechamento do MVP) | Em andamento |

## Passos da Fase 3 (em andamento)

| Passo | Status | PR |
|---|---|---|
| Checkpoint da organização de `src/core` e `src/data` e plano de preparação | Concluído | |
| Preparação A: `core/heroes/`, `core/actions/` e `data/balance/` divididos por assunto, `data/simulation.ts` (sem mudar comportamento) | Concluído | [#28](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/28) |
| Preparação B: cálculo de stats em etapas (Potencial, Raridade, fixos/%, fome no fim) com detalhamento por fonte; herói com Potencial/nível/XP neutros; save v14 | Concluído | [#29](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/29) |
| Preparação C: fronteira run/meta, pontuação em `src/data`, save v15 (v0.3.0) | Concluído | [#30](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/30) |
| Bloco 1: XP e leveling dos heróis (XP por inimigo, nível no amanhecer, +8% HP/ATQ/DEF por nível), save v16 (v0.3.1) | Concluído | [#31](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/31) |
| Bloco 1: sorteio do Potencial e nota consolidada (v0.3.2) | Concluído | [#32](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/32) |
| Ajuste: herói que chega tarde demais para comer antes da noite pernoita na taverna; save v17 (v0.3.3) | Concluído | [#33](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/33) |
| Bloco 1: ficha de stats do herói com cada fonte (v0.3.4) | Concluído | [#34](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/34) |
| Bloco 1: árvore de talentos (2 caminhos por classe, 40 talentos, 1 ponto a cada 3 níveis, respec 20 × pontos), save v18 (v0.3.5) | Concluído | [#35](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/35) |
| Bloco 2: ajustes antes dos equipamentos: ícones embutidos no build, área Colinas (Ervas Finas e Especiarias), coleta 6–8s, peso de classe por tag volta a 3, texto "Greybox da Fase 3" (v0.3.6) | Concluído | [#36](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/36) |
| Bloco 2: ferramentas de teste: painel de debug (`?debug=1`: velocidade, +ouro, receitas, pular para a noite N, semente fixa), semente da run (save v19), copiar relatório, pratos de cada classe no Balcão (v0.3.7) | Concluído | [#37](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/37) |
| Bloco 2, equipamentos (a): Espada/Armadura/Amuleto com bônus por raridade e nível, drop ≈ 2% × custo (Lich sempre) no lugar do ingrediente, equipamento ocupa 1 slot do estoque, save v20 (v0.3.8) | Concluído | [#38](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/38) |
| Bloco 2, equipamentos (b): melhoria Despensa (+4 slots de estoque por nível, 3 níveis, base 40g), save v21 (v0.3.9) | Concluído | [#39](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/39) |
| Bloco 2, equipamentos (c): 3 slots no herói (Arma, Armadura, Acessório), painel de equipar no Balcão, bônus na ficha de stats (Itens equipados), herói dispensado devolve os itens, save v22 (v0.3.10) | Concluído | [#40](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/40) |
| Bloco 3: pontuação nova (+ chefes × 150 + níveis da equipe × 10), fórmula de prestígio em `src/data`, indicador de pontuação e prestígio estimado na barra de cima, save v23 (v0.3.11) | Concluído | [#41](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/41) |
| Bloco 3: conversão da pontuação em Pontos de Prestígio ao fechar a run (derrota ou Nova partida no meio), prestígio ganho na tela de derrota, saldo no menu inicial (v0.3.12) | Concluído | [#42](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/42) |
| Bloco 3: catálogo de relíquias e tela de Prestígio no menu; relíquias numéricas (Tomo do Veterano, Estandarte Antigo, Bolsa do Mercador, Baú sem Fundo, Cofre Herdado) (v0.3.13) | Concluído | [#43](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/43) |
| Bloco 3: relíquias de mecânica: Pé de Coelho (chance de drop), Sangue Nobre (piso do Potencial), Martelo do Mestre de Obras (custo do reparo) (v0.3.14) | Concluído | [#44](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/44) |
| Bloco 5: regras de base do combate: dano mínimo de 10% do ataque bruto, intervalo de entrada 2 s → 0,75 s (noites 10–35), inimigos que sobram batem na taverna no amanhecer, escala dos inimigos 10%/noite, save v24 (v0.3.15) | Concluído | [#45](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/45) |
| Ajustes da auditoria de código, achados 1 a 20: proteção dos saves (cópia do que não abre, ajuste ao balanceamento, falha ao gravar, duas abas), tank, pernoite, cozinha, números na tela, dispensa de herói, preço do reparo, testes de talentos e limpeza de código (v0.3.16) | Concluído | [#47](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/47) |
| Bloco 5: Potencial dos inimigos com a curva dos heróis e teto por noite (positivo 0 → +45% até a noite 40; negativo −45% → 0 entre as noites 40 e 80), sorteado na entrada; nota só no modo debug; save v25 (v0.3.17) | Concluído | [#48](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/48) |
| Bloco 5: equipamentos dos inimigos (1%/noite por slot a partir da noite 20, até 40%; nível pela fórmula nova; bônus multiplicado pela escala da noite; +15% de XP por item; ícone no combate) e nível dos drops = max(1, ⌊noite²/(100 + noite)⌋); save v26 (v0.3.18) | Concluído | [#49](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/49) |
| Bloco 5: talentos de vilão do Esqueleto, Zumbi e Necromante nas noites 15/30/45 e do Lich por aparição a partir da 15; talentos de stat multiplicam o valor final; registro mostra os talentos que disparam; save v27 (v0.3.19) | Concluído | [#50](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/50) |
| Bloco 5: inimigos novos Carniçal (noite 12), Espectro (16), Cavaleiro da Morte (20) e Abominação (chefe, 22, alternando com o Lich), com habilidades, talentos e ícones; escala dos inimigos 7%/noite (v0.3.20) | Concluído | [#51](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/51) |
| Correções das auditorias da v0.3.20: ouro do debug fora da pontuação, ATQ da fila no amanhecer com talentos, Garras esquivadas sem sangramento, herói caído perde Definhar e corte de cura; preço dos pratos em ouro (±1g por raridade), chance pela conta total e ouro com fração, save v28 (v0.3.21) | Concluído | [#52](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/52) |
| Correções da auditoria semanal da v0.3.21 (achados 1 e 2): "Importar" pede confirmação antes de substituir a partida, também no menu inicial; "Prestígio e relíquias" no menu fecha a partida perdida, então os PP entram no saldo e a loja abre depois de recarregar na derrota; primeiros testes automáticos de tela (v0.3.22) | Concluído | [#53](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/53) |
| Bloco 6: números das relíquias (Estandarte +8%, Bolsa +10%, Baú +4 slots, Cofre +25 de ouro, Martelo −15% por nível; custos iguais) (v0.3.23) | Concluído | [#54](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/54) |
| Bloco 6: estrutura sem mudar números: efeitos com prazo nos heróis (B1), propriedades no item (B4, drops ainda sem nenhuma) e etiquetas em inimigos e classes (B5) (v0.3.24) | Concluído | [#55](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/55) |
| Bloco 6: crescimento do herói: Agilidade e crítico (5% + 0,5%/Agi, dano 150% + 1%/Agi; inimigos ainda sem), nível +8% até o 20 e +4% depois, velocidade no Potencial (±15%), ficha e registro; save v29 (v0.3.25) | Concluído | [#56](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/56) |
| Bloco 6: Força e Constituição (inteiros, ×10) mediando HP, ATQ e DEF (66% na DEF); Potencial, raridade, nível e Estandarte só nos atributos; Armadura e Amuleto dão atributos; inimigos com regras próprias; ficha e debug; save v30 (v0.3.26) | Concluído | [#57](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/57) |
| Bloco 6: curva da noite (B2): 7%/noite até a 45 e 12% depois, noite depois do chefe com −25% de orçamento, fixo do item do inimigo fora da escala (v0.3.27) | Concluído | [#58](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/58) |
| Bloco 6: reputação em níveis (venda +1, golpe direto −2, teto 10), +3 p.p. de entrada e +2% no recomendado por nível, demanda ×0,97 por venda no dia, preço recomendado calculado pelos ingredientes; painel e demanda no cardápio; save v31 (v0.3.28) | Concluído | [#59](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/59) |
| Bloco 6: nível de itens e melhorias (B7): botão Melhorar de Dia (10g × raridade × 1,5^(nível − 1)), propriedades sorteadas por slot e raridade que escalam com o nível, espaço para encantamentos nos épicos, Muralhas/Reforço/Fogão/Despensa sem teto, custo das melhorias ×1,5 (v0.3.29) | Concluído | [#60](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/60) |
| Bloco 6: conferência final com o bot: Muralhas e Reforço com teto 5, inimigos +18% por noite depois da 45 (v0.3.30) | Concluído | [#61](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/61) |
| Correções da auditoria semanal da v0.3.21 (achados 3 a 9): tela sem vazar no celular, nomes de heróis sem repetir, "Precisa de 1 prato à noite" de Dia, maldição mais forte vale, HP do reparo igual ao que falta na barra, grafia "Druida" e dispensar herói só de Dia (v0.3.31) | Em revisão | [#62](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/62) |

## Objetivo da Fase 2
Gestão diurna (coleta por raridade, estoque, receitas, cardápio, clientes, heróis) e defesa noturna (auto-battler, HP/dano/reparo da taverna, derrota). Especificação em `PHASE_2_SPEC.md` (arquivos do projeto). Um PR por bloco; com o passo extra da v0.2.2, versões 0.2.0 a 0.2.5, mais as melhorias da 0.2.6, a correção do upkeep da 0.2.7, a qualidade de código da 0.2.8, os ajustes de QoL e Longevidade da 0.2.9 e o menu da 0.2.10.

## Passos da Fase 2 (concluída)

| Passo | Status | PR |
|---|---|---|
| Definir escopo e especificação da Fase 2 | Concluído | |
| Bloco 1: raridades, Dia 60s/Noite 30s com pausa e pular para a Noite, estoque 20×10, Caçador/Coletor, schemaVersion 2 (v0.2.0) | Concluído | [#10](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/10) |
| Bloco 2: receitas, preparo, cardápio com preço e venda a clientes (v0.2.1) | Concluído | [#11](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/11) |
| Cozinha e coleta: escassez por preço, tempo de preparo com fila, lotes 5x/10x, cardápio só com pratos prontos (v0.2.2) | Concluído | [#12](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/12) |
| Bloco 3: atração, recrutamento e upkeep de heróis (v0.2.3) | Concluído | [#14](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/14) |
| Bloco 4: combate noturno e HP/dano da taverna (v0.2.4) | Concluído | [#16](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/16) |
| Bloco 5: upgrades, reparo da taverna e tela de derrota (v0.2.5) | Concluído | [#17](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/17) |
| Melhorias pós-Bloco 5: raridades 60/25/10/5, UI em abas, Druídas Urso/Tigre com habilidades, Pular para o Dia e ícones na UI (v0.2.6) | Concluído | [#18](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/18) |
| Refeição do recrutamento paga a 1ª noite, números com 1 casa decimal, aba Coleta e áreas de coleta (v0.2.7) | Concluído | [#19](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/19) |
| Qualidade de código: aba aberta calcula sozinha, combate/seletores/save divididos, save com zod, lint e Prettier (v0.2.8) | Concluído | [#20](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/20) |
| Ajustes de QoL e Longevidade: noite acaba com a onda (teto 45s), reputação, preço e escolha do prato, receitas mais tarde, coleta só do útil, chefe na noite 7, registro de combate arredondado (v0.2.9) | Concluído | [#21](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/21) |
| Menu inicial e transições Dia/Noite (v0.2.10) | Concluído | [#23](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/23) |
| Ajustes pré-aceite: coleta lista só os ingredientes possíveis, Zumbi com Provocar, Necromante entra protegido, ordem da equipe define o tank (v0.2.11) | Concluído | [#24](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/24) |
| Ajustes pré-aceite pt.2: bebidas, fluxo de clientes pela reputação, lotação com Salão, Garçom como gerador, Linhas de produção (v0.2.12) | Concluído | [#25](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/25) |
| Validar aceite da Fase 2 no navegador (site ao vivo, v0.2.12) | Concluído | |
| Ícones: rascunho v1 do conjunto SVG (sem integração; integrar após a v0.2) | Concluído | [#13](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/13) |

## Passos da Fase 1 (concluída)

| Passo | Status | PR |
|---|---|---|
| Scaffold Vite + React + TS + Tailwind + Vitest e interfaces do core | Concluído | [#1](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/1) |
| Balanceamento: Garçom 10g, ouro inicial 20g | Concluído | [#2](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/2) |
| Motor do core: loop, relógio, geradores, ações, save | Concluído | [#3](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/3) |
| Versionamento: CHANGELOG, versão 0.1.0 e tag automática | Concluído | [#6](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/6) |
| UI greybox: recursos, Caçador/Garçom com compra, Dia/Noite, save/export/import/reset | Concluído | [#7](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/7) |
| Deploy automático da `main` no GitHub Pages | Concluído | [#8](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/8) |
| Validar critério de aceite da Fase 1 no navegador (site ao vivo, v0.1.1) | Concluído | |

## Decisões
- **Bloco 6, conferência final (Luca, 2026-12-30):** Muralhas e Reforço voltam ao teto 5 (a taverna sem teto segurava o topo); Fogão e Despensa seguem sem teto; inimigos +18% por noite depois da 45. Bot: sem relíquias os otimizados ficam em 57/58 noites; com tudo no máximo, 30%/25% chegam à 100.
- **Bloco 6, nível de itens e melhorias (Luca, 2026-12-27):** Melhorar de Dia, +1 nível por 10g × raridade (1/1,5/2/3) × 1,5^(nível − 1), no estoque ou vestido; propriedades por slot (arma ATQ/crítico/dano crítico/velocidade, armadura DEF/HP, acessório qualquer), sem repetir, valores no nível 1 de um quarto da proposta (ATQ +0,25, HP +2, crítico +0,25%...) × raridade e +10% por nível (escolhido depois do bot); épicos prontos para encantamentos do slot (fogo, queimadura, congelamento; lista vazia por ora); inimigos sem propriedades; Muralhas, Reforço (×0,9/nível), Fogão (×0,85/nível) e Despensa sem teto; custo das melhorias ×1,5.
- **Bloco 6, reputação, demanda e preço (Luca, 2026-12-27):** venda +1, golpe direto na taverna −2 (cliente que vai embora não tira, por enquanto); 5 × (L + 1) pontos por nível, teto 10; +3 p.p. de entrada e +2% no recomendado por nível; demanda ×0,97 por venda no dia; recomendado = ingredientes × margem; novo modelo de entrada do cliente num PR próprio depois.
- **Bloco 6, curva da noite (Luca, 2026-12-27):** 7%/noite até a 45 e 12% depois, −25% de orçamento depois do chefe, fixo do item do inimigo fora da escala; itens de atributo dos inimigos ficam como estão (com tudo no máximo, ~1 em 3 runs chega à noite 100 nos testes).
- **Bloco 6, Força e Constituição (Luca, 2026-12-26):** Força ×ATQ, Constituição ×HP e 66% do ganho na DEF (atributo 100 = ×1, valores ×10 para serem inteiros); nível, Potencial, raridade e Estandarte só sobem atributos; itens dão atributos, exceto o dano da Espada; inimigos ainda sem atributos próprios.
- **Bloco 6, crescimento do herói (Luca, 2026-12-26):** Agilidade 6/4/2/2 (Bárbaro/Druida/Sacerdote/Paladino) dá o crítico; inimigos ganham Agilidade depois, para os dois lados serem iguais. Direção: atributos (Força, Constituição, Agilidade; depois Intelecto, Espírito, Carisma) passam a mediar ATQ/DEF/HP, e o ATQ direto fica só para itens.
- **Bloco 6, estrutura (Luca, 2026-12-26):** propriedades do item são stats extras sorteados por cima do bônus do tipo; drops sem propriedades até a B7. Efeitos com prazo começam só nos heróis.
- **Bloco 6, entrevista do rebalanceamento (Luca, 2026-12-26):** entram as bases B1–B9; relíquias com números novos e ~20 runs para quem joga bem comprar tudo; noite 100 vem da curva da noite (item do inimigo fora da multiplicação, noite leve depois do chefe, +7%/noite até a 45 e +12% depois); reputação em níveis, demanda e preço calculado; propriedades de item por slot e raridade; nível com rendimento menor depois do 20, Agilidade e crítico, velocidade no Potencial; itens e melhorias com nível sem teto; etiquetas. Detalhes em `status.json`. Conteúdo novo só depois dos 7 PRs.
- **Preço do cardápio (Luca, 2026-12-25):** em ouro (±1g, um preço por raridade, de metade ao dobro do recomendado, ±5g a partir de 20g); chance de entrar pelo preço cobrado e, no pedido de prato + bebida, pela conta total (por enquanto); ouro das vendas guarda a fração.
- **Bloco 5, inimigos novos (2026-12-25):** Carniçal na noite 12 (sem talento até a 15), Espectro na 16 (raro na 25), Cavaleiro da Morte na 20, Abominação na 22, stats da proposta; XP = 10 × custo, ouro 3/5/10; Abominação dá o mesmo que o Lich; Intangível evita golpes e habilidades, não sangramento; um chefe por noite, alternando da 22 em diante (Abominação evolui nas 32/42/52); os dois chefes podem vir equipados. Escala dos inimigos 7%/noite (antes 10%), escolhida após testes do bot.
- **Bloco 5, talentos de vilão (2026-12-25):** talentos de Esqueleto, Zumbi, Necromante e Lich com os números da proposta; o Lich conta aparições a partir da noite 15 (poderes nas 17, 27 e 37 quando alternar com a Abominação); invocados também têm os talentos; o registro mostra os talentos que disparam; a Legião conta os outros Esqueletos vivos, inclusive invocados.
- **Bloco 5, equipamentos dos inimigos (2026-12-25):** bônus do item vestido multiplicado pela escala da noite (como o dos heróis pelos níveis); itens depois da noite 20 (+1%/noite por slot, até 40%, escolhido pelo Luca após testes do bot); o Lich também pode vir equipado.
- **Bloco 5, entrevista (2026-12-25, vale sobre a proposta onde diferir):** sem relíquias, quem joga bem cai entre as noites 40 e 60; conteúdo base (até a noite 22) visível para qualquer jogador em ~5 runs; dificuldade nova a partir da 15, nada novo depois da 45. Item vestido pelo inimigo usa a fórmula nova de nível e dá +15% de XP por item (até +45%), sem aumentar o drop. Sem avisos de talentos/mecânicas antes do tutorial; registro da noite só com ícone de equipado; nota de Potencial só no modo debug. Lich e Abominação alternam da 22 em diante e evoluem por aparição. Talentos dos inimigos novos definidos (ver `status.json`). Variações de balanceamento só em testes locais, valores no PR só com decisão do Luca.
- **Bloco 5: rework dos vilões (2026-12-24):** dano mínimo = 10% do ataque bruto; intervalo de entrada dos inimigos 2 s até a noite 10, −0,05 s/noite até 0,75 s; cada inimigo que sobra no amanhecer bate na taverna com o ATQ (reduzido pelo Reforço); escala dos inimigos 10%/noite (antes 8%); Potencial dos inimigos com teto por noite (positivo cheio na 40, negativo some na 80); equipamentos dos inimigos 2%/noite por slot a partir da 8, até 60%, sem drop vindo do item vestido; talentos de vilão nas noites 15/30/45 (Lich por aparição); inimigos novos Carniçal, Espectro, Cavaleiro da Morte e Abominação. Nível do item dropado = max(1, ⌊noite²/(100 + noite)⌋) (2026-12-22). 5 PRs, v0.3.15 a v0.3.19.
- **Auditoria de código (2026-12-25):** herói que já recebeu o prato quando anoitece pernoita e paga; dispensar um herói é recusado se o estoque não tem espaço para os itens equipados (antes, o que não coubesse se perdia); "Reparar tudo" custa a soma dos reparos de 25% (do zero, 99 de ouro em vez de 120).
- **Bloco 3: runs, pontuação, prestígio e relíquias (2026-12-19):** runs sem limite de noites, acabam só com o HP da taverna em 0. Pontuação = noites × 100 + inimigos × 10 + ouro total ÷ 10 + chefes × 150 + níveis somados da equipe no fim × 10. Pontos de Prestígio = ⌊√(pontuação ÷ 50)⌋. Relíquias com custo do nível N = base × N, máximo 5 níveis (Sangue Nobre 4): Tomo do Veterano +10% XP (base 3), Estandarte Antigo +5% HP/ATQ/DEF (5), Bolsa do Mercador +5% ouro das vendas (3), Baú sem Fundo +2 slots de estoque (2), Cofre Herdado +10 ouro inicial (2), Pé de Coelho +20% na chance de drop de equipamento (4), Sangue Nobre: lado negativo do Potencial encolhe 9 pontos por nível (6), Martelo do Mestre de Obras −10% no custo do reparo (2). Compra só entre runs (tela de derrota ou menu), valendo na run seguinte; "Nova partida" no meio da run converte a pontuação como a derrota. Relíquias de offline no Bloco 4. 4 PRs: v0.3.11 pontuação + indicador, v0.3.12 conversão, v0.3.13 relíquias numéricas + tela de Prestígio, v0.3.14 relíquias de mecânica.
- **Cronograma da Fase 3 (2026-12-14):** novo Bloco 5 "Rework dos vilões" (talentos de vilão pelo nº de noites, Potencial e equipamentos para inimigos com teto que cresce com as noites); o rebalanceamento geral passa a ser o Bloco 6.
- **Colinas (2026-12-14):** nova área com metade dos ingredientes da coleta, sem outras diferenças por enquanto. Floresta: Ervas, Frutas, Cevada; Colinas: Ervas Finas, Especiarias; Carne nas duas. Coleta 6–8s (era 5–7s).
- **Equipamentos (2026-12-14):** equipamentos com 3 slots (Arma, Armadura, Acessório); por enquanto Arma dá ATQ, Armadura DEF/HP e Acessório HP, mas sem regra fixa de slot = 1 atributo (no futuro itens darão atributos de outras classes, ex.: armadura com Intelecto para o Sacerdote). Nível do item = noite do drop; bônus cresce com nível e raridade. Drop ≈ 2% × custo do inimigo, Lich sempre (números finais no Bloco 6). Combate deixa de dropar ingrediente. Equipamento não empilha; melhoria Despensa +4 slots por nível. Descartar só apaga (venda de itens no futuro). Qualquer classe usa qualquer item por enquanto (no futuro itens de classe e aprendizado, ex.: Bárbaro de duas mãos que aprende espada de uma mão); herói dispensado devolve os itens. Poções no Bloco 4. Etapas: (a) dados e drops, (b) estoque/Despensa/descarte, (c) painel de equipar. QoL de teste aprovado: painel de debug com ?debug=1, seed visível/fixa, copiar relatório, chances de classe no Balcão.
- **Regras de equipar (Luca aprovou "por enquanto" em 2026-12-19):** equipar e tirar só de Dia; trocar devolve o item antigo ao mesmo slot do estoque; tirar precisa de slot livre; herói dispensado devolve os itens e o que não couber se perde; o bônus do item é fixo e entra depois da raridade do herói (não é multiplicado por ela).
- **Heróis pelo cardápio (2026-12-14):** peso de classe por tag volta a 3 (v0.2.3; estava 1,5 desde a v0.2.9).
- **Preparação da Fase 3 (2026-12-12):** 3 PRs pequenos (A organização, B stats em etapas, C run/meta) como um passo só, v0.3.0.
- **Fome (2026-12-12):** aplica no fim do cálculo, −50% do ataque final.
- **Potencial (2026-12-12):** só HP, ATQ e DEF (velocidade fora); atributos futuros (Intelecto, Agilidade) entram pelos dados.
- **Leveling (2026-12-13):** XP = 10 × custo do inimigo (Lich 100, invocados 0), todo herói que começou a noite ganha o XP inteiro; nível sobe no amanhecer; L→L+1 custa 20 × L; +8% de HP, ATQ e DEF por nível. Números finais no Bloco 5.
- **Árvore de talentos (2026-12-13):** 2 caminhos por classe, 3 fileiras (abrem com 0, 2 e 4 pontos no caminho), 1 ponto a cada 3 níveis, aprender só de Dia, respec 20 de ouro × pontos, zera com a run; os 40 talentos da proposta lançados juntos.
- **Cura (2026-12-13):** cura e reviver seguem como % do HP máximo do alvo; o nível do Sacerdote não aumenta a cura. A evolução virá dos talentos e de atributos futuros.
- **Curva do Potencial (2026-12-13):** ±45% por stat; metade negativo uniforme, metade positivo com topo raro (45% × sorteio³); nota 0–100% (50% = neutro).
- **Herói que pernoita (2026-12-13):** herói que chega com menos tempo que atendimento + refeição (hoje 3s + 5s) antes da noite pernoita. De noite não vai embora e pode comer (paga), mas não pode ser recrutado; ao amanhecer paga o que estava comendo e volta a esperar um prato (20s), precisando comer de novo. UI: selo "Pernoitando" e aviso "Recrutável amanhã, depois de comer de novo".

- **Stack:** Vite + React + TypeScript + Tailwind + Vitest.
- **Core puro:** `src/core` sem React/DOM; `step(state, dt)` é função pura. A UI só lê snapshots e dispara ações.
- **Dados:** recursos e geradores como `Record` por id; catálogos declarativos em `src/data` (`balance.ts`, `rarities.ts`, `items.ts`).
- **Ouro inicial:** 20g (era 10g).
- **Garçom:** na Fase 2 deixou de ser gerador (sem conversão automática); volta depois como upgrade que acelera o consumo dos clientes.
- **Custo de gerador:** `floor(base × 1.15^quantidade)`.
- **Ciclo (Fase 2):** Dia 60s com coleta, Noite sem coleta (30s até a v0.2.8; desde a v0.2.9 acaba quando a onda cai, teto de 45s). O Dia 1 começa pausado; há Pausar/Continuar e Pular para a Noite (só de Dia).
- **Tick:** 100ms; dt real limitado a 1s por tick (tempo de aba em segundo plano é descartado), sub-passos de 0,1s.
- **Autosave:** a cada 10s no `localStorage`.
- **Save:** JSON com `schemaVersion` + `migrate()`; export/import em Base64 de JSON.
- **Status:** atualizado em cada PR e conferido por uma tarefa diária, que também atualiza a planilha Google Sheets.
- **Seletores da UI:** próximo custo, "dá para comprar", segundos restantes e progresso da fase vêm de `src/core/selectors.ts`; a UI só formata.
- **Save pela UI:** também em `beforeunload`/`pagehide`; hard reset pede um segundo clique de confirmação.
- **Versionamento:** SemVer `0.FASE.PASSO`; versão no `package.json`, `CHANGELOG.md` e tag `vX.Y.Z` criada automaticamente ao mergear na `main`.
- **Save da Fase 1:** o `schemaVersion` 2 não migra saves v1: o save antigo é descartado sem aviso e começa uma partida nova.
- **Raridades:** comum/incomum/raro/épico; desde a v0.2.6 a coleta e os heróis rolam 60/25/10/5% (antes 50/25/15/10%), respeitando as raridades válidas de cada ingrediente.
- **Caçador e Coletor:** comprados com ouro, custo `floor(10 × 1.15^n)`, cada unidade trabalha em paralelo com ações de 5–7s (3–6s até a v0.2.6); a 1ª ação garante Carne Comum / Ervas.
- **Estoque:** 20 slots, pilhas de até 10 do mesmo item e raridade; com estoque cheio o item coletado se perde. Descarte de 1 unidade ou da pilha.
- **RNG:** determinístico (mulberry32), com estado salvo em `rngSeed`; sorteios recebem um RNG injetável nos testes.
- **Clientes (Bloco 2):** 1 a cada 8s, 5s comendo; chance de entrar = 60% × e^−(fator − 1), limitada a 5–95% (até a v0.2.8: 60% × (recomendado / escolhido)²); o prato é sorteado com peso pelo preço recomendado (v0.2.9).
- **Taverna (Bloco 4):** o dano vaza para a taverna em `30/(30+defesa)` do golpe no herói, 100% sem heróis de pé; herói sem prato da sua tag no upkeep luta com −50% de ataque. Bloco 5: reparo, upgrades e derrota.
- **Receitas conhecidas (Bloco 4):** partida nova começa só com o Bife Temperado; Salada de Frutas ao sobreviver à noite 2, Carne Cozida Fina à 4, Filé à Especiarias à 7 (primeiro chefe; v0.2.9, antes 1/2/5).
- **Cozinha (v0.2.2):** pedir consome os ingredientes e põe na fila (até 20); um prato por vez, também à noite. Tempo por raridade: comum 3–5s, incomum 6–9s, raro 10–15s, épico 16–24s, vezes o multiplicador da cozinha (upgrades futuros). Pronto sem espaço, espera. Cancelar devolve os ingredientes. Botões 5x/10x só com ingredientes para o lote todo.
- **Escassez da coleta:** depois da raridade, o item sai com peso (1/valor)^1, com valor = menor preço por ingrediente entre os pratos que o usam. Hoje: Ervas 45% / Frutas 55% na raridade comum; Ervas Finas 45% / Frutas 55% na incomum.
- **Cardápio:** só aceita prato pronto; depois de entrar, fica mesmo se o estoque zerar.
- **Cardápio:** 2 slots; preço de cada prato em % do recomendado (50–200%, passos de 10%). Recomendados: Bife 6g, Carne Cozida Fina 12g, Filé 25g/40g (raro/épico), Salada 5g/10g (comum/incomum).
- **Clientes:** de Dia, 1 a cada 8s sorteia um prato do cardápio com estoque e entra com chance 60% × (1/fator)², de 5% a 95%; sem prato pronto, passa direto. Serve a raridade mais baixa, come 5s e paga ao terminar (termina mesmo se a noite chegar).
- **Save v3:** migra o save da v0.2.0 mantendo o progresso.
- **Heróis (Bloco 3):** stats = (base + flat) × (1 + %), com raridade (+0/15/30/50%) e fome (−50% ataque) como modificadores; raças/equipamentos entram igual. Base HP/ATQ/DEF/VEL: Bárbaro 90/14/4/1.1, Druída 100/10/8/1, Sacerdote 70/6/4/1, Paladino 130/8/12/0.9.
- **Combate (Bloco 4):** ação a cada 2,5s/velocidade; dano = ataque × 30/(30+defesa). Habilidades: Golpe Brutal (Bárbaro), Escudo Sagrado (Paladino), Luz Restauradora (Sacerdote, cura/revive), Urso/Tigre automático (Druída). Inimigos Esqueleto, Zumbi, Necromante (invoca), Lich (chefe na noite 7, depois a cada 5; antes 5, 10...); onda = 1 + noite pontos, +8%/noite.
- **Taverna e morte (Bloco 4):** 400 HP; HP 0 = derrota. Herói caído revive com ouro de Dia (30/60/100/160) ou pelo Sacerdote. Ouro por inimigo, 50% de ingrediente, vitória = 3 + 2×noite.
- **Upgrades (Bloco 5):** de Dia, custo base × 1,6^nível. Muralhas +100 HP (5×, 40), Reforço −10% dano na taverna (5×, 50), Cardápio +1 slot (2×, 60), Fogão −15% preparo (4×, 35), Garçom comer 20% mais rápido (3×, 30).
- **Reparo e penalidade (Bloco 5):** reparo de Dia em 25% ou tudo, 0,15 × (1 + % perdido) ouro/HP. Danificada: vendas e chance de herói até −50%, proporcional ao HP perdido.
- **Derrota (Bloco 5):** pontuação = noites × 100 + inimigos × 10 + ouro total da partida ÷ 10; Nova partida zera tudo.
- **Chegada de heróis:** de Dia aos 15s, 35s e 55s (50% cada); classe com peso 1 + 1,5 × tags (3 até a v0.2.8) que gosta nos pratos prontos do cardápio; espera 20s por prato, come 5s, paga e fica recrutável até a noite. A primeira chance da partida traz um Druída comum garantido.
- **Equipe e upkeep:** até 4 heróis; taxa 0/10/25/50 ouro por raridade. Na virada para a noite cada um come 1 prato com sua tag e paga 0/2/5/10 ouro; sem isso, fome (−50% ataque) até o dia seguinte. Desde a v0.2.7, a refeição da visita paga o upkeep (prato e ouro) da 1ª noite do recém-recrutado.
- **UI em abas (v0.2.6):** barra fixa no topo (fase, tempo, pausa, pular, ouro) e abas Taverna (combate à noite, defesa, cardápio), Cozinha (fila, receitas, estoque, coleta), Balcão (heróis) e Melhorias; Save no rodapé; ao anoitecer a aba Taverna abre sozinha.
- **Druídas (v0.2.6):** só 1 Urso tanque atrai ataques (sem Paladino de pé, o 1º Druída vivo); outros abaixo de 40% de HP viram Urso defensivo (+50% DEF, sem atrair); os demais são Tigre. Carga a cada 4 ações: Urso Regeneração 1% do HP máx./s por 10s (renova); Tigre Garras = ataque + sangramento de 50% do dano em 5s (soma e renova). Morte por sangramento dá ouro e drop.
- **Pular para o Dia (v0.2.6):** só com a onda toda derrotada; amanhecer na hora, o tempo pulado não conta para a cozinha. Desde a v0.2.9 a Noite já acaba sozinha quando a onda cai (teto de 45s).
- **QoL e Longevidade (v0.2.9, playtest com bot):** reputação conta as vendas (sem efeito ainda); cliente escolhe o prato com peso pelo preço recomendado; chance de entrar = 60% × e^−(fator − 1) (ótimo no preço recomendado; regras com `kind` para estilos de clientes); receitas nas noites 2/4/7; coleta só de ingredientes de receitas conhecidas (`COLLECTION`); primeiro chefe na noite 7, depois a cada 5. Leveling fica para o início da Fase 3.
- **Ícones na UI (v0.2.6):** componente `Icon` (máscara CSS com `currentColor`) usando `public/icons/`.
- **Números na UI (v0.2.7):** no máximo 1 casa decimal, arredondado para o mais próximo. Desde a v0.2.9, também no registro de combate.
- **Coleta (v0.2.7):** aba própria; cada Caçador/Coletor trabalha numa área (dropdown por unidade, mais "Enviar todos para…", que também vale para os novos). Hoje só a Floresta, com os mesmos itens e probabilidades.
- **Rolagem de combate (v0.2.7):** golpes, habilidades, cura, Escudo Sagrado e Regeneração de heróis e inimigos variam ±15% (média igual); a UI mostra a faixa de ATQ. O registro de combate guarda a noite inteira, com rolagem.
- **Save validado com zod (v0.2.8):** escolha do Luca; a forma do save fica em `src/core/save/schema.ts`. O formato não mudou.
- **Lint e formatação (v0.2.8):** oxlint (o plugin de TypeScript do ESLint ainda não suporta o TypeScript 7) e Prettier; o deploy roda `npm run lint` e `npm run format:check`, e o workflow `ci.yml` checa lint, formatação, tipos e testes em todo PR (aprovado por Luca).
- **UI por aba (v0.2.8):** cada aba em `src/ui/tabs/` chama só os seus seletores; só a aba aberta roda a cada tick.
- **Menu inicial (v0.2.10):** aparece ao abrir o jogo, com Continuar (só com partida em andamento), Nova partida (segundo clique confirma se apagaria uma partida) e Importar save. O tempo de jogo fica parado com o menu aberto; botão Menu no rodapé e Voltar ao menu na derrota.
- **Transições Dia/Noite (v0.2.10):** aviso em tela cheia de 1,5s ("Noite N: os inimigos se aproximam", "Amanhece: Dia N") com o tempo de jogo parado (escolha do Luca); vale também para os botões de pular. À noite o fundo fica azulado.
- **Zumbi e Necromante (v0.2.11):** Zumbi provoca a cada 3 ações (vai para a frente, −15% de dano dos golpes por 6s, renova sem acumular); Necromante que entra sozinho chega com um Esqueleto invocado na frente.
- **Ordem da equipe (v0.2.11):** reordenável de Dia (↑↓); o tank é o 1º Paladino ou Druída vivo na ordem (antes, Paladino com prioridade fixa); só ele atrai os ataques.
- **Aceite da Fase 2 (2026-12-12):** validado por Luca na v0.2.12. Balanceamento fica para a Fase 3, depois do leveling e de outras fontes de buff.
- **Bebidas (v0.2.12):** Cevada (Coletor) vira Cerveja (2 Cevada, 4g, liberada na noite 1), com fila de preparo (5, 1 por vez) e seção de cardápio próprias. Pedido com os dois: 45% prato, 30% bebida, 25% ambos; heróis só pedem pratos.
- **Clientes (v0.2.12):** um cliente a cada 15s ÷ (1 + 2% × vendas), mínimo 5s. Lotação 3 (clientes e heróis); lotado, o cliente vai embora e a chance de herói se perde. Salão +1 lugar (3 níveis).
- **Garçons (v0.2.12):** atendimento de 3s por pessoa antes de comer; o taverneiro atende 1 por vez e cada Garçom contratado (20g, ×1,5) soma 1. O upgrade antigo Garçom virou Garçons no save.
- **Cozinha (v0.2.12):** fila de pratos com 10 lugares; Linhas de produção +1 prato em paralelo (2 níveis). Fogão e Linhas valem só para pratos.
- **GitHub Pages:** a `main` é publicada em https://lucacoelho-rgb.github.io/ProjectHearth/ a cada merge; a base `/ProjectHearth/` vai só no build do workflow. PRs de infraestrutura não sobem a versão.
- **Skills do Matt Pocock (2026-12-24):** tarefas e specs criadas por elas ficam nas GitHub Issues; `status.json` continua sendo a fonte de verdade do andamento. Configuração em `docs/agents/`.

## Outros PRs
- [#4](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/4) Status do projeto: mergeado
- [#5](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/5) Regra de atualização do status a cada PR: mergeado
- [#6](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/6) Versionamento: mergeado
- [#9](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/9) Status: Fase 1 concluída: mergeado
- [#13](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/13) Ícones: rascunho v1 do conjunto SVG em `public/icons/` (sem integração na UI até fechar a v0.2): mergeado
- [#15](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/15) Status: sincronização diária (2026-12-11): mergeado
- [#22](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/22) Nomes dos heróis (PR do Luca): mergeado
- [#26](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/26) Status: Fase 2 concluída: mergeado
- [#27](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/27) Status: sincronização diária (2026-12-12): mergeado
- [#46](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/46) Configuração das skills do Matt Pocock: mergeado

## Sincronização do status
A tarefa diária "Revisão diária da planilha de status" roda todo dia às 16:00 (Brasília): confere os PRs e este status e atualiza só a [planilha Google Sheets](https://docs.google.com/spreadsheets/d/1yd85WjlAyLOb2KxBTv82orJkiADRiDVKJgoGYBrQ3XU/edit).

## Fora do escopo da Fase 1
Combate, receitas/sinergias, heróis, cartas/relíquias, prestígio, offline multi-hora, loja e bibliotecas externas de estado.

## Convenção de status (`status.json`)
`steps[].status` usa: `todo`, `in_progress`, `in_review`, `done`, `blocked`. `pullRequests[].state` usa: `open`, `merged`, `closed`.

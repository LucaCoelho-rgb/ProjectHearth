# Changelog

Histórico de versões do Hearth. Regras em [CLAUDE.md](CLAUDE.md#versionamento).
Cada versão tem uma tag `vX.Y.Z` no GitHub, criada automaticamente quando o PR que muda a versão é mergeado.

## [Não lançado]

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

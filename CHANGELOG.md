# Changelog

Histórico de versões do Hearth. Regras em [CLAUDE.md](CLAUDE.md#versionamento).
Cada versão tem uma tag `vX.Y.Z` no GitHub, criada automaticamente quando o PR que muda a versão é mergeado.

## [Não lançado]
- Deploy automático da `main` no GitHub Pages: https://lucacoelho-rgb.github.io/ProjectHearth/ (#8).
- Fase 1 concluída: critério de aceite validado no site ao vivo com a v0.1.1 (#9).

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

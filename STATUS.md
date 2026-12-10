# Status do projeto Hearth

> Versão legível de [`status.json`](status.json), que é a fonte de verdade para ferramentas e LLMs.
> Atualize os dois arquivos juntos sempre que um PR for mergeado ou uma decisão mudar.

**Atualizado em:** 2026-12-10
**Fase atual:** 1, Greybox matemático (concluída em 2026-12-10, aceite validado no site ao vivo)
**Próximo passo:** Definir escopo e especificação da Fase 2
**Versão:** 0.1.1 (tag `v0.1.1`, histórico em [`CHANGELOG.md`](CHANGELOG.md))
**Jogar no navegador:** https://lucacoelho-rgb.github.io/ProjectHearth/ (atualizado a cada merge na `main`)

## Objetivo da Fase 1
Validar o loop por `deltaTime`, o ciclo Dia/Noite, a geração e conversão de recursos e o Save/Load numa UI minimalista. Especificação completa em `PHASE_1_SPEC.md` (arquivos do projeto).

## Passos

| Passo | Status | PR |
|---|---|---|
| Scaffold Vite + React + TS + Tailwind + Vitest e interfaces do core | Concluído | [#1](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/1) |
| Balanceamento: Garçom 10g, ouro inicial 20g | Concluído | [#2](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/2) |
| Motor do core: loop, relógio, geradores, ações, save | Concluído | [#3](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/3) |
| Versionamento: CHANGELOG, versão 0.1.0 e tag automática | Concluído | [#6](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/6) |
| UI greybox: recursos, Caçador/Garçom com compra, Dia/Noite, save/export/import/reset | Concluído | [#7](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/7) |
| Deploy automático da `main` no GitHub Pages | Concluído | [#8](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/8) |
| Validar critério de aceite da Fase 1 no navegador (site ao vivo, v0.1.1) | Concluído | |
| Definir escopo e especificação da Fase 2 | A fazer | |

## Decisões

- **Stack:** Vite + React + TypeScript + Tailwind + Vitest.
- **Core puro:** `src/core` sem React/DOM; `step(state, dt)` é função pura. A UI só lê snapshots e dispara ações.
- **Dados:** recursos e geradores como `Record` por id; balanceamento declarativo em `src/data/balance.ts`.
- **Ouro inicial:** 20g (era 10g).
- **Garçom:** custo base 10g, igual ao Caçador.
- **Custo de gerador:** `floor(base × 1.15^quantidade)`.
- **Ciclo:** Dia 30s com produção, Noite 15s sem produção.
- **Tick:** 100ms; dt real limitado a 1s por tick (tempo de aba em segundo plano é descartado), sub-passos de 0,1s.
- **Autosave:** a cada 10s no `localStorage`.
- **Save:** JSON com `schemaVersion` + `migrate()`; export/import em Base64 de JSON.
- **Status:** atualizado em cada PR e conferido por uma tarefa diária, que também atualiza a planilha Google Sheets.
- **Seletores da UI:** próximo custo, "dá para comprar", segundos restantes e progresso da fase vêm de `src/core/selectors.ts`; a UI só formata.
- **Save pela UI:** também em `beforeunload`/`pagehide`; hard reset pede um segundo clique de confirmação.
- **Versionamento:** SemVer `0.FASE.PASSO`; versão no `package.json`, `CHANGELOG.md` e tag `vX.Y.Z` criada automaticamente ao mergear na `main`.
- **GitHub Pages:** a `main` é publicada em https://lucacoelho-rgb.github.io/ProjectHearth/ a cada merge; a base `/ProjectHearth/` vai só no build do workflow. PRs de infraestrutura não sobem a versão.

## Outros PRs
- [#4](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/4) Status do projeto: mergeado
- [#5](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/5) Regra de atualização do status a cada PR: mergeado
- [#6](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/6) Versionamento: mergeado
- [#9](https://github.com/LucaCoelho-rgb/ProjectHearth/pull/9) Status: Fase 1 concluída: aberto

## Sincronização do status
A tarefa diária "Atualizar status do Hearth" roda todo dia às 7:33 (Brasília): confere este status contra os PRs, abre PR de correção se houver diferença e atualiza a [planilha Google Sheets](https://docs.google.com/spreadsheets/d/1yd85WjlAyLOb2KxBTv82orJkiADRiDVKJgoGYBrQ3XU/edit).

## Fora do escopo da Fase 1
Combate, receitas/sinergias, heróis, cartas/relíquias, prestígio, offline multi-hora, loja e bibliotecas externas de estado.

## Convenção de status (`status.json`)
`steps[].status` usa: `todo`, `in_progress`, `in_review`, `done`, `blocked`. `pullRequests[].state` usa: `open`, `merged`, `closed`.

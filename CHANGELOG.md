# Changelog

Histórico de versões do Hearth. Regras em [CLAUDE.md](CLAUDE.md#versionamento).
Cada versão tem uma tag `vX.Y.Z` no GitHub, criada automaticamente quando o PR que muda a versão é mergeado.

## [Não lançado]
- Deploy automático da `main` no GitHub Pages: https://lucacoelho-rgb.github.io/ProjectHearth/ (#8).

## [0.1.0] - 2026-12-10 — Core da Fase 1
Ponto de restauração antes da UI.
- Scaffold Vite + React + TypeScript + Tailwind + Vitest e interfaces do core (#1).
- Balanceamento: Garçom 10g, ouro inicial 20g (#2).
- Motor do core: loop por deltaTime, relógio Dia/Noite, geradores, ações, save/export (#3).
- Status do projeto em `status.json` e `STATUS.md` (#4, #5).
- Versionamento: `CHANGELOG.md`, versão no `package.json` e tag automática.

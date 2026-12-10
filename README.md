# Hearth

Jogo idle de taverna medieval (Idle / Roguelike / Manager) para browser.

## Stack
Vite + React + TypeScript + Tailwind CSS + Vitest.

## Estrutura
- `src/core/` — motor em TypeScript puro (sem React/DOM): estado, relógio Dia/Noite, geradores, ações, save e loop (`step(state, dt)`).
- `src/data/` — balanceamento declarativo (custos, taxas, durações, ouro inicial).
- `src/ui/` — React + Tailwind; só lê snapshots e dispara ações.

## Scripts
```bash
npm install
npm run dev        # servidor de desenvolvimento
npm test           # testes (Vitest)
npm run typecheck  # checagem de tipos
npm run build      # build de produção
```

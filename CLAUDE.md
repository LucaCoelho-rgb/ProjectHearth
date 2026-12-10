# Instruções para agentes

## Status do projeto
- `status.json` é a fonte de verdade do andamento (fase, passos, PRs, decisões). `STATUS.md` é a versão legível.
- **Todo PR deve atualizar os dois no próprio PR**: status do passo, número/estado do PR em `pullRequests`, novas decisões em `decisions` e `updatedAt`.
- Ao abrir o PR, marque o passo como `in_review`; o passo vira `done` e o PR vira `merged` no PR seguinte, ou na conferência diária automática.
- Valores de `status`: `todo`, `in_progress`, `in_review`, `done`, `blocked`. Estado de PR: `open`, `merged`, `closed`.
- Existe uma planilha Google Sheets espelhando o mesmo status (controle secundário, mantido fora do repositório).

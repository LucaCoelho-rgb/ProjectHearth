# Instruções para agentes

## Status do projeto
- `status.json` é a fonte de verdade do andamento (fase, passos, PRs, decisões). `STATUS.md` é a versão legível.
- **Todo PR deve atualizar os dois no próprio PR**: status do passo, número/estado do PR em `pullRequests`, novas decisões em `decisions` e `updatedAt`.
- Ao abrir o PR, marque o passo como `in_review`; o passo vira `done` e o PR vira `merged` no PR seguinte, ou na conferência diária automática.
- Valores de `status`: `todo`, `in_progress`, `in_review`, `done`, `blocked`. Estado de PR: `open`, `merged`, `closed`.
- Existe uma planilha Google Sheets espelhando o mesmo status (controle secundário, mantido fora do repositório).

## Versionamento
- Formato `0.FASE.PASSO` (SemVer 0.x): o número do meio é a fase; o último sobe a cada passo concluído. Ex.: `0.1.0` = core da Fase 1, `0.1.1` = UI greybox, `0.2.0` = início da Fase 2. `1.0.0` = primeira versão jogável pública.
- PR que conclui um passo (código do jogo) sobe a versão em `package.json` (e `package-lock.json`), adiciona a entrada em `CHANGELOG.md` e atualiza `version` em `status.json`/`STATUS.md`. PRs só de documentação não sobem a versão; registram em "Não lançado" do `CHANGELOG.md`, se relevante.
- Ao mergear na `main`, o workflow `.github/workflows/tag-release.yml` cria a tag `v<versão>`. Não crie tags à mão.
- Para voltar atrás, use o botão "Revert" do PR no GitHub, ou compare/baixe o código de uma tag em Releases/Tags. Não reescreva o histórico da `main`.

## UI
- Cada painel da UI greybox é um componente React próprio em `src/ui/components/` (ex.: `PhasePanel`, `KitchenPanel`, `MenuPanel`), recebendo só views dos seletores e callbacks de ação. Assim cada um pode virar aba/menu com arte depois sem mexer no core.
- Não junte painéis num componente só nem coloque regra de jogo neles; um painel novo de um bloco novo entra como componente novo.

## Qualidade de código
- Antes de abrir ou atualizar um PR, rode `npm run format`, `npm run lint`, `npm run typecheck` e `npm test`. O workflow `.github/workflows/ci.yml` roda as mesmas checagens (com `format:check`) e o `npm run build` em todo PR e falha se algo não passar.
- Lint é o oxlint (`.oxlintrc.json`), porque o plugin de TypeScript do ESLint ainda não suporta o TypeScript 7. Formatação é o Prettier (`.prettierrc.json`).
- Não desligue regras de lint para passar no CI; se uma regra não fizer sentido num trecho, use `// oxlint-disable-next-line <regra>` com um comentário explicando o motivo.
- Arquivos com mais de 400 linhas ou funções muito longas devem ser divididos por assunto (como `src/core/combat/`, `src/core/selectors/` e `src/core/save/`).
- A UI segue a regra da seção UI: cada aba em `src/ui/tabs/` chama só os seletores dela.

## Agent skills

Configuração das [skills do Matt Pocock](https://github.com/mattpocock/skills). Onde uma skill divergir deste arquivo, vale este arquivo.

### Issue tracker

Tarefas e specs ficam nas GitHub Issues deste repositório, via `gh api`. Veja `docs/agents/issue-tracker.md`.

### Triage labels

Os cinco papéis usam as etiquetas padrão, de mesmo nome. Veja `docs/agents/triage-labels.md`.

### Domain docs

Contexto único: `GLOSSARY.md` e `docs/adr/` na raiz, criados quando forem necessários. Veja `docs/agents/domain.md`.

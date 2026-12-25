# Tarefas e specs: GitHub Issues

As tarefas e specs criadas pelas skills do Matt Pocock ficam nas [Issues do ProjectHearth](https://github.com/LucaCoelho-rgb/ProjectHearth/issues). O repositório é público, então as issues também são.

- `status.json` continua sendo a fonte de verdade do andamento. As issues detalham o trabalho; fase, passos e PRs são atualizados como manda o `CLAUDE.md`.
- Crie issues só neste repositório, nunca em `mattpocock/skills`.
- Escreva as issues em português.

## Operações

Use `gh api` (REST). Nas threads do Claude na nuvem, `gh issue`, `gh pr` e GraphQL são recusados. `R=repos/LucaCoelho-rgb/ProjectHearth` nos exemplos.

- **Criar:** `gh api $R/issues -f title="..." -F body=@arquivo.md -f "labels[]=ready-for-agent"`
- **Ler:** `gh api $R/issues/<n>` e `gh api "$R/issues/<n>/comments?per_page=100"`
- **Listar:** `gh api "$R/issues?state=open&labels=ready-for-agent&per_page=100" --jq '.[] | select(.pull_request == null) | {number, title}'` (a API devolve PRs junto; o `select` os tira)
- **Comentar:** `gh api $R/issues/<n>/comments -F body=@arquivo.md`
- **Pôr etiqueta:** `gh api $R/issues/<n>/labels -f "labels[]=..."`
- **Tirar etiqueta:** `gh api -X DELETE $R/issues/<n>/labels/<etiqueta>`
- **Fechar:** comente o motivo e depois `gh api -X PATCH $R/issues/<n> -f state=closed`
- **Sub-issue:** `gh api $R/issues/<mãe>/sub_issues -F sub_issue_id=<id>`
- **Bloqueio:** `gh api $R/issues/<n>/dependencies/blocked_by -F issue_id=<id da que bloqueia>`
- **Ver bloqueios abertos:** `gh api $R/issues/<n>/dependencies/blocked_by --jq '[.[] | select(.state == "open")] | length'` (0 = pode começar)

O `<id>` de sub-issue e bloqueio é o campo `.id` de `gh api $R/issues/<n>`, não o número `#n`. Se uma dessas duas operações falhar, escreva `Parte de #<n>` ou `Bloqueada por: #<n>` no topo do corpo da issue.

"Publish to the issue tracker" = criar uma issue. "Fetch the relevant ticket" = ler a issue e os comentários.

## Pull requests como pedidos

**PRs as a request surface: no.** _(A skill `/triage` lê esta linha. Mude para `yes` se PRs de fora passarem a valer como pedidos.)_

## Wayfinding operations

Usadas por `/wayfinder`. O **mapa** é uma issue, e as decisões são sub-issues dela.

- **Mapa:** issue com a etiqueta `wayfinder:map`.
- **Decisão:** sub-issue do mapa com `wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling` ou `wayfinder:task`. O GitHub cria a etiqueta no primeiro uso.
- **Fronteira:** `gh api "$R/issues/<mapa>/sub_issues?per_page=100" --jq '.[] | select(.state == "open" and (.assignees | length) == 0) | {number, title}'`, tirando as que têm bloqueio aberto. A primeira da lista vence.
- **Pegar:** `gh api $R/issues/<n>/assignees -f "assignees[]=LucaCoelho-rgb"`, antes de qualquer trabalho.
- **Resolver:** comente a resposta, feche a issue e acrescente uma linha com o link em `## Decisions so far` no mapa.

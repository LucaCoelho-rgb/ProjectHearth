# Documentação do domínio

Contexto único: um `GLOSSARY.md` na raiz e as decisões de arquitetura (ADRs) em `docs/adr/`.

## Antes de explorar o código

- Leia `GLOSSARY.md` e os ADRs da área em que vai mexer.
- Se não existirem, siga em frente sem avisar nem propor criá-los. A skill `/domain-modeling` os cria quando o primeiro termo ou decisão for resolvido.

## Ao escrever

- Use os termos do glossário em issues, testes, refatorações e hipóteses, sem trocar por sinônimos que ele manda evitar.
- Se faltar um conceito, veja se o projeto já usa outro nome; se for mesmo uma lacuna, anote para `/domain-modeling`.
- Se a proposta contrariar um ADR, diga isso claramente: _"Contraria o ADR-0007, mas vale reabrir porque…"_

Decisões de design e balanceamento do jogo continuam em `decisions` no `status.json`. ADRs são só para decisões técnicas difíceis de reverter.

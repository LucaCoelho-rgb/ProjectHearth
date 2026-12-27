# Ícones do Hearth (rascunho v1)

Conjunto simples de ícones SVG para representar e separar os conceitos do jogo. Desde a v0.2.6 eles aparecem na UI pelo componente `Icon` (`src/ui/Icon.tsx`). Desde a v0.3.6 os SVGs são embutidos no bundle no build (`src/ui/iconSources.ts`), sem download de cada arquivo; um teste (`src/ui/icons.test.ts`) falha se a UI pedir um ícone que não existe.

- **Ver todos:** abra `/icons/preview.html` com `npm run dev` (ou, depois do merge, em https://lucacoelho-rgb.github.io/ProjectHearth/icons/preview.html). A página lê `icons.json`, então precisa de servidor; abrir o arquivo direto do disco não carrega os ícones.
- **Onde ficam:** `public/icons/<categoria>/<id>.svg`. O nome do arquivo é o mesmo id usado em `src/data/` (ex.: `ingredientes/ervas_finas.svg`, `pratos/file_especiarias.svg`).
- **Lista:** `icons.json` tem todas as categorias e ids.

## Estilo

- `viewBox="0 0 24 24"`, conteúdo dentro de 2 a 22px, sem preenchimento.
- Traço de 2px, pontas e junções arredondadas (`stroke-linecap/linejoin="round"`).
- Cor única via `currentColor`: o ícone pega a cor do texto do elemento pai. Assim a mesma arte serve para todas as raridades.
- Legível de 16px a 48px.

## Categorias

| Pasta | Ícones |
| --- | --- |
| `ingredientes/` | carne, ervas, ervas_finas, especiarias, frutas, cevada |
| `pratos/` | bife_temperado, carne_cozida_fina, file_especiarias, salada_frutas |
| `bebidas/` | cerveja |
| `tags/` | terroso, picante, salgado, doce, maltado |
| `classes/` | barbaro, druida, druida_urso, druida_tigre, sacerdote, paladino |
| `funcoes/` | tank, dps, healer |
| `inimigos/` | esqueleto, zumbi, necromante, lich |
| `upgrades/` | muralhas, reforco, cardapio_extra, fogao, linhas, salao, despensa |
| `habilidades/` | golpe_brutal, escudo_sagrado, luz_restauradora, erguer_mortos, nova_sombria, regeneracao, garras, provocar |
| `geradores/` | cacador, coletor, garcom |
| `status/` | vida, ataque, defesa, acao (barra de ação), forca (Força), constituicao (Constituição), agilidade (crítico), escudo (absorve dano), sangramento, nivel (nível do herói), experiencia (XP), potencial (Potencial do herói) |
| `talentos/` | os 40 talentos da árvore (mesmo id de `src/data/talents.ts`) |
| `basicos/` | ficha (ficha de stats do herói), talentos (árvore de talentos), debug (painel de debug), relatorio (copiar relatório), velocidade (velocidade do jogo), equipamento (equipar herói), ouro, dia, noite, taverna, cozinha, estoque, cardapio, cliente, tempo, raridade, reviver, derrota, reparar, pontuacao, balcao, melhorias, pausar, continuar, pular_noite, pular_dia, salvar, coleta, menu, nova_partida, importar, bebidas, lotacao, prestigio (Pontos de Prestígio), reputacao (nível de reputação da taverna), melhorar_item (subir o nível de um equipamento) |
| `areas/` | floresta, colinas |
| `equipamentos/` | espada, armadura, amuleto |
| `reliquias/` | tomo_veterano, estandarte_antigo, bolsa_mercador, bau_sem_fundo, cofre_herdado, pe_de_coelho, sangue_nobre, martelo_mestre |

## Tinta por raridade

Use as mesmas cores da greybox (`RARITY_TEXT` em `src/ui/format.ts`):

| Raridade | Tailwind | Hex |
| --- | --- | --- |
| comum | `text-neutral-600` | `#525252` |
| incomum | `text-green-700` | `#15803d` |
| raro | `text-blue-700` | `#1d4ed8` |
| epico | `text-purple-700` | `#7e22ce` |

Sugestões fixas: ouro `#ca8a04` (`text-yellow-600`), vida `#dc2626` (`text-red-600`).

## Como a UI usa

`src/ui/Icon.tsx` coloca o SVG embutido direto na página, com `currentColor`, então o ícone herda a cor do texto ao redor (ex.: `text-blue-700` para raro):

```tsx
<Icon name="ingredientes/carne" />
```

O mapa de ids do jogo para ícones fica em `src/ui/icons.ts` (ex.: upgrade `cardapio` -> `upgrades/cardapio_extra`, gerador `hunter` -> `geradores/cacador`).

## Como adicionar um ícone

1. Desenhe no grid 24×24 com as mesmas regras de traço (copie o cabeçalho `<svg ...>` de qualquer arquivo).
2. Salve como `public/icons/<categoria>/<id>.svg`, com o id do `src/data/`.
3. Adicione o id em `icons.json` (e o nome em português em `NAMES` no `preview.html`).

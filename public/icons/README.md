# Ícones do Hearth (rascunho v1)

Conjunto simples de ícones SVG para representar e separar os conceitos do jogo. **Ainda não estão ligados à UI**: a integração entra depois de fechar a v0.2.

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
| `ingredientes/` | carne, ervas, ervas_finas, especiarias, frutas |
| `pratos/` | bife_temperado, carne_cozida_fina, file_especiarias, salada_frutas |
| `tags/` | terroso, picante, salgado, doce |
| `classes/` | barbaro, druida, druida_urso, druida_tigre, sacerdote, paladino |
| `funcoes/` | tank, dps, healer |
| `inimigos/` | esqueleto, zumbi, necromante, lich |
| `upgrades/` | muralhas, reforco, cardapio_extra, fogao, garcom_agil |
| `habilidades/` | golpe_brutal, escudo_sagrado, luz_restauradora, erguer_mortos, nova_sombria |
| `geradores/` | cacador, coletor, garcom |
| `status/` | vida, ataque, defesa, acao (barra de ação), escudo (absorve dano) |
| `basicos/` | ouro, dia, noite, taverna, cozinha, estoque, cardapio, cliente, tempo, raridade, reviver, derrota, reparar, pontuacao |

## Tinta por raridade

Use as mesmas cores da greybox (`RARITY_TEXT` em `src/ui/format.ts`):

| Raridade | Tailwind | Hex |
| --- | --- | --- |
| comum | `text-neutral-600` | `#525252` |
| incomum | `text-green-700` | `#15803d` |
| raro | `text-blue-700` | `#1d4ed8` |
| epico | `text-purple-700` | `#7e22ce` |

Sugestões fixas: ouro `#ca8a04` (`text-yellow-600`), vida `#dc2626` (`text-red-600`).

## Como integrar depois (sugestão)

Para o `currentColor` funcionar, o SVG precisa estar inline (um `<img src>` não herda a cor). O caminho mais simples no Vite:

```tsx
// src/ui/Icon.tsx (futuro)
import carne from '../../public/icons/ingredientes/carne.svg?raw';
<span className="text-blue-700" dangerouslySetInnerHTML={{ __html: carne }} />
```

Ou mover a pasta para `src/assets/icons/` e importar com `import.meta.glob('./**/*.svg', { query: '?raw', eager: true })`, montando um mapa `categoria/id -> svg`. Um componente `Icon` pequeno (`<Icon name="ingredientes/carne" />`) mantém os painéis sem saber de arquivos.

## Como adicionar um ícone

1. Desenhe no grid 24×24 com as mesmas regras de traço (copie o cabeçalho `<svg ...>` de qualquer arquivo).
2. Salve como `public/icons/<categoria>/<id>.svg`, com o id do `src/data/`.
3. Adicione o id em `icons.json` (e o nome em português em `NAMES` no `preview.html`).

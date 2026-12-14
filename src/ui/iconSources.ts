/**
 * SVGs de public/icons embutidos no bundle no build (import.meta.glob com ?raw).
 * Antes o componente Icon baixava cada arquivo por URL (máscara CSS): com muitos ícones
 * montando de uma vez, endereço base diferente ou cache expirado, alguns apareciam vazios.
 * Embutidos, não dependem de rede nem do caminho do site.
 */
const RAW = import.meta.glob('../../public/icons/**/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const PREFIX = '../../public/icons/';

/** `categoria/id` → SVG pronto para inline (tamanho 100%, herda a cor do texto). */
export const ICON_SVGS: ReadonlyMap<string, string> = new Map(
  Object.entries(RAW).map(([path, svg]) => [
    path.slice(PREFIX.length, -'.svg'.length),
    svg
      .trim()
      .replace(/\swidth="[^"]*"/, ' width="100%"')
      .replace(/\sheight="[^"]*"/, ' height="100%"'),
  ]),
);

/** SVG do ícone `categoria/id`, ou `undefined` se não existir. */
export function iconSvg(name: string): string | undefined {
  return ICON_SVGS.get(name);
}

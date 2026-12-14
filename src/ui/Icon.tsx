import { iconSvg } from './iconSources';

interface Props {
  /** Caminho `categoria/id` dentro de public/icons (ex.: "ingredientes/carne"). */
  name: string;
  /** Tamanho em px (padrão 16). */
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Ícone SVG de public/icons, embutido no bundle (ver iconSources.ts) e pintado com a cor do
 * texto (currentColor). Só apresentação: os painéis passam o nome, sem saber de arquivos.
 * Nome sem arquivo vira um quadrado tracejado (e aviso no console), em vez de sumir calado.
 */
export function Icon({ name, size = 16, className = '', title }: Props) {
  const svg = iconSvg(name);
  if (!svg && import.meta.env.DEV) console.warn(`[Icon] ícone inexistente: ${name}`);
  return (
    <span
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      title={title}
      data-icon={name}
      data-icon-missing={svg ? undefined : true}
      className={`inline-block shrink-0 align-[-0.15em] [&>svg]:block ${svg ? '' : 'rounded-sm border border-dashed border-current opacity-50'} ${className}`}
      style={{ width: size, height: size }}
      // oxlint-disable-next-line react/no-danger -- SVG estático do próprio repositório (public/icons), embutido no build.
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  );
}

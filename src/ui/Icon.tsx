import type { CSSProperties } from 'react';

interface Props {
  /** Caminho `categoria/id` dentro de public/icons (ex.: "ingredientes/carne"). */
  name: string;
  /** Tamanho em px (padrão 16). */
  size?: number;
  className?: string;
  title?: string;
}

/**
 * Ícone SVG de public/icons, pintado com a cor do texto (currentColor) via máscara CSS.
 * Só apresentação: os painéis passam o nome, sem saber de arquivos.
 */
export function Icon({ name, size = 16, className = '', title }: Props) {
  const url = `url(${import.meta.env.BASE_URL}icons/${name}.svg)`;
  const style: CSSProperties = {
    width: size,
    height: size,
    backgroundColor: 'currentColor',
    maskImage: url,
    WebkitMaskImage: url,
    maskSize: 'contain',
    WebkitMaskSize: 'contain',
    maskRepeat: 'no-repeat',
    WebkitMaskRepeat: 'no-repeat',
    maskPosition: 'center',
    WebkitMaskPosition: 'center',
  };
  return (
    <span
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      title={title}
      data-icon={name}
      className={`inline-block shrink-0 align-[-0.15em] ${className}`}
      style={style}
    />
  );
}

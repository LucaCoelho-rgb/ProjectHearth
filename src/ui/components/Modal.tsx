import { useEffect, type ReactNode } from 'react';
import type { RarityId } from '../../data/rarities';
import { RARITY_CLASSES } from '../format';

interface Props {
  /** Nome da janela para leitores de tela. */
  label: string;
  title: ReactNode;
  /** Cor da borda e do fundo. */
  rarity: RarityId;
  /** Largura máxima (classe do Tailwind). */
  width: 'max-w-2xl' | 'max-w-3xl';
  onClose: () => void;
  children: ReactNode;
  [data: `data-${string}`]: string | number;
}

/** Janela sobre o jogo: fundo escuro, título e botão Fechar. Fecha com Esc e com clique fora. */
export function Modal({ label, title, rarity, width, onClose, children, ...data }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className={`max-h-full w-full ${width} overflow-y-auto rounded border-2 p-4 ${RARITY_CLASSES[rarity]}`}
        onClick={(e) => e.stopPropagation()}
        {...data}
      >
        <div className="mb-2 flex items-start justify-between gap-2">
          <h2 className="text-base">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-neutral-600 bg-white px-2 py-0.5 text-sm hover:bg-neutral-200"
          >
            Fechar
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

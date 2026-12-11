import { useEffect, useRef } from 'react';

/**
 * Registro de combate da noite inteira, com rolagem. Acompanha as linhas novas
 * enquanto o jogador está no fim; se ele subir para ler, a posição fica parada.
 */
export function CombatLog({ lines }: { lines: string[] }) {
  const box = useRef<HTMLOListElement>(null);
  const atBottom = useRef(true);

  useEffect(() => {
    const el = box.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [lines.length]);

  if (lines.length === 0) return null;
  return (
    <div className="mt-2">
      <div className="mb-1 flex justify-between text-xs opacity-70">
        <span>Registro de combate</span>
        <span className="tabular-nums">{lines.length} linha(s)</span>
      </div>
      <ol
        ref={box}
        onScroll={(e) => {
          const el = e.currentTarget;
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 8;
        }}
        className="max-h-48 space-y-0.5 overflow-y-auto rounded bg-neutral-100 p-2 text-xs"
        data-log
      >
        {lines.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ol>
    </div>
  );
}

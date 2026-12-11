import type { DefenseView } from '../../core';

interface Props {
  defense: DefenseView;
  onRestart: () => void;
}

/** Aviso de derrota (a tela completa, com pontuação, vem no Bloco 5). */
export function DefeatBanner({ defense, onRestart }: Props) {
  if (!defense.defeated) return null;
  return (
    <section className="rounded border-2 border-red-600 bg-red-50 p-4 text-red-900" role="alert" data-defeat>
      <h2 className="text-xl font-bold">A taverna caiu</h2>
      <p className="text-sm">
        A partida acabou na noite {defense.night}, depois de {defense.nightsSurvived} noite(s) sobrevivida(s).
      </p>
      <button
        type="button"
        onClick={onRestart}
        className="mt-2 rounded border border-red-700 bg-white px-3 py-1 hover:bg-red-100"
      >
        Começar de novo
      </button>
    </section>
  );
}

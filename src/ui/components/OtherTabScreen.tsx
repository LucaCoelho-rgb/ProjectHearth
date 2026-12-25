/** O jogo foi aberto em outra aba depois desta: esta parou para não gravar por cima do progresso da outra. */
export function OtherTabScreen() {
  return (
    <main className="mx-auto mt-16 max-w-sm space-y-4 text-center font-mono" role="alert" data-other-tab>
      <h1 className="text-xl font-bold">O jogo está aberto em outra aba</h1>
      <p className="text-sm">Esta aba parou para não apagar o progresso da outra.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded border-2 border-amber-700 bg-amber-100 px-4 py-2 font-bold text-amber-950 hover:bg-amber-200"
      >
        Jogar nesta aba
      </button>
    </main>
  );
}

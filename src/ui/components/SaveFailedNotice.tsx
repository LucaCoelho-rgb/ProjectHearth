/** Aviso enquanto o navegador recusa a gravação do save (ex.: armazenamento cheio). */
export function SaveFailedNotice() {
  return (
    <p className="bg-red-700 px-4 py-2 text-center font-mono text-sm text-white" role="alert" data-save-failed>
      <b>O progresso não está sendo salvo.</b> O navegador recusou a gravação, talvez por falta de espaço. Exporte o
      save no fim da página antes de fechar o jogo.
    </p>
  );
}

import { useState } from 'react';
import type { EngineCommand, EngineCommandResult } from '../../core';
import { Icon } from '../Icon';
import { LOAD_ERRORS } from '../loadErrors';

interface Props {
  command: (command: EngineCommand) => EngineCommandResult;
  onHardReset: () => void;
  /** Texto do relatório para bugs (versão, semente, momento da partida e save). */
  getReport: () => string;
}

export function SavePanel({ command, onHardReset, getReport }: Props) {
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmImport, setConfirmImport] = useState(false);

  const saveNow = () => {
    const result = command({ type: 'saveNow' });
    if (result.type !== 'saved') return;
    setMessage(
      result.savedAt === null
        ? 'Não foi possível salvar. Exporte o save para não perder o progresso.'
        : `Salvo às ${new Date(result.savedAt).toLocaleTimeString('pt-BR')}.`,
    );
  };

  const exportSave = async () => {
    const result = command({ type: 'exportSave' });
    if (result.type !== 'exported') return;
    setText(result.payload);
    try {
      await navigator.clipboard.writeText(result.payload);
      setMessage('Save exportado e copiado para a área de transferência.');
    } catch {
      setMessage('Save exportado abaixo. Copie o texto manualmente.');
    }
  };

  const copyReport = async () => {
    const report = getReport();
    setText(report);
    try {
      await navigator.clipboard.writeText(report);
      setMessage('Relatório copiado: cole na mensagem do bug.');
    } catch {
      setMessage('Relatório abaixo. Copie o texto manualmente.');
    }
  };

  const importSave = () => {
    if (!confirmImport) {
      setConfirmImport(true);
      return;
    }
    setConfirmImport(false);
    const result = command({ type: 'importSave', payload: text });
    if (result.type !== 'imported') return;
    setMessage(result.result.ok ? 'Save importado.' : LOAD_ERRORS[result.result.error]);
  };

  const reset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    onHardReset();
    setConfirmReset(false);
    setText('');
    setMessage('Jogo resetado.');
  };

  const button = 'rounded border border-neutral-600 px-3 py-1 hover:bg-neutral-200';

  return (
    <section className="rounded border border-neutral-400 p-4">
      <h2 className="mb-2 font-bold">
        <Icon name="basicos/salvar" /> Save
      </h2>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={saveNow}>
          Salvar agora
        </button>
        <button type="button" className={button} onClick={exportSave}>
          Exportar
        </button>
        <button
          type="button"
          className={confirmImport ? 'rounded border border-red-700 bg-red-600 px-3 py-1 text-white' : button}
          onClick={importSave}
          onBlur={() => setConfirmImport(false)}
        >
          {confirmImport ? 'Substituir a partida atual?' : 'Importar'}
        </button>
        <button type="button" className={button} onClick={copyReport} data-copy-report>
          <Icon name="basicos/relatorio" /> Copiar relatório
        </button>
        <button
          type="button"
          onClick={reset}
          onBlur={() => setConfirmReset(false)}
          className={`rounded border px-3 py-1 ${
            confirmReset ? 'border-red-700 bg-red-600 text-white' : 'border-red-600 text-red-700 hover:bg-red-50'
          }`}
        >
          {confirmReset ? 'Confirmar reset?' : 'Hard reset'}
        </button>
      </div>
      <textarea
        aria-label="Texto do save para exportar ou importar"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="O save exportado aparece aqui. Para importar, cole um save e clique em Importar."
        rows={3}
        className="mt-2 w-full rounded border border-neutral-400 p-2 text-xs break-all"
      />
      {message && (
        <p className="text-sm" role="status">
          {message}
        </p>
      )}
    </section>
  );
}

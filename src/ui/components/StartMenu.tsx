import { useState } from 'react';
import type { EngineCommand, EngineCommandResult, StartMenuView } from '../../core';
import { Icon } from '../Icon';
import { LOAD_ERRORS } from '../loadErrors';

interface Props {
  view: StartMenuView;
  /** Há um save guardado que não abriu. */
  hasBackup: boolean;
  command: (command: EngineCommand) => EngineCommandResult;
  onContinue: () => void;
  /** Começa do zero; `reset` diz se é preciso apagar a partida atual. */
  onNewGame: (reset: boolean) => void;
  /** Abre/fecha a tela de Prestígio (relíquias). */
  onPrestige: () => void;
}

/** Menu inicial: continuar, nova partida (com confirmação) e importar save. O jogo fica parado. */
export function StartMenu({ view, hasBackup, command, onContinue, onNewGame, onPrestige }: Props) {
  const [confirmNew, setConfirmNew] = useState(false);
  const [importing, setImporting] = useState(false);
  const [confirmImport, setConfirmImport] = useState(false);
  const [text, setText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);

  const newGame = () => {
    if (view.confirmNewGame && !confirmNew) {
      setConfirmNew(true);
      return;
    }
    onNewGame(view.newGameResets);
  };

  const importSave = () => {
    if (!confirmImport) {
      setConfirmImport(true);
      return;
    }
    setConfirmImport(false);
    const result = command({ type: 'importSave', payload: text });
    if (result.type !== 'imported') return;
    if (result.result.ok) onContinue();
    else setMessage(LOAD_ERRORS[result.result.error]);
  };

  const restoreBackup = () => {
    const result = command({ type: 'restoreBackup' });
    if (result.type !== 'imported') return;
    if (result.result.ok) onContinue();
    else setBackupMessage(`${LOAD_ERRORS[result.result.error]} Ele continua guardado.`);
  };

  const button = 'flex w-full items-center justify-center gap-2 rounded border-2 px-4 py-2 font-bold transition-colors';
  const primary = `${button} border-amber-700 bg-amber-100 text-amber-950 hover:bg-amber-200`;
  const secondary = `${button} border-neutral-500 hover:bg-neutral-200`;

  return (
    <section className="mx-auto mt-16 max-w-sm space-y-6 text-center" data-start-menu>
      <header>
        <Icon name="basicos/taverna" size={48} className="text-amber-700" />
        <h1 className="mt-2 text-4xl font-bold tracking-wide">Hearth</h1>
        <p className="text-sm opacity-70">Taverna de dia, fortaleza à noite · v{__APP_VERSION__}</p>
        <p
          className="mt-2 text-sm tabular-nums"
          data-prestige-balance
          title="Pontos de Prestígio, que ficam entre as partidas"
        >
          <Icon name="basicos/prestigio" size={14} /> {view.prestigePoints} PP
        </p>
      </header>
      {hasBackup && (
        <div className="space-y-2 rounded border-2 border-red-700 p-3 text-left text-sm" role="alert" data-save-backup>
          <p>
            <b>Um save seu não abriu nesta versão do jogo.</b> Ele está guardado neste navegador. Se abrir agora, ele
            substitui a partida atual.
          </p>
          <button type="button" className={secondary} onClick={restoreBackup}>
            Tentar abrir o save guardado
          </button>
          {backupMessage && (
            <p className="text-red-700" role="status">
              {backupMessage}
            </p>
          )}
        </div>
      )}
      <div className="space-y-3">
        {view.canContinue && (
          <button type="button" className={primary} onClick={onContinue}>
            <Icon name="basicos/continuar" /> Continuar{' '}
            <span className="font-normal opacity-70">(Dia {view.dayNumber})</span>
          </button>
        )}
        <button
          type="button"
          className={
            confirmNew ? `${button} border-red-700 bg-red-600 text-white` : view.canContinue ? secondary : primary
          }
          onClick={newGame}
          onBlur={() => setConfirmNew(false)}
        >
          <Icon name="basicos/nova_partida" />{' '}
          {confirmNew ? `Encerrar a partida atual (+${view.pendingPrestige} PP)?` : 'Nova partida'}
        </button>
        <button type="button" className={secondary} onClick={onPrestige}>
          <Icon name="basicos/prestigio" /> Prestígio e relíquias
        </button>
        <button type="button" className={secondary} onClick={() => setImporting((v) => !v)} aria-expanded={importing}>
          <Icon name="basicos/importar" /> Importar save
        </button>
      </div>
      {importing && (
        <div className="space-y-2 text-left">
          <textarea
            aria-label="Save exportado para importar"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Cole aqui o save exportado."
            rows={3}
            className="w-full rounded border border-neutral-400 p-2 text-xs break-all"
          />
          <button
            type="button"
            className={confirmImport ? `${button} border-red-700 bg-red-600 text-white` : secondary}
            onClick={importSave}
            onBlur={() => setConfirmImport(false)}
          >
            {confirmImport ? 'Substituir a partida atual?' : 'Importar e jogar'}
          </button>
          {message && (
            <p className="text-sm text-red-700" role="status">
              {message}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

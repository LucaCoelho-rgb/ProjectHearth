import type { LoadErrorCode } from '../core';

/** Mensagens de erro ao importar um save (painel de Save e menu inicial). */
export const LOAD_ERRORS: Record<LoadErrorCode, string> = {
  empty: 'Cole um save antes de importar.',
  'invalid-base64': 'Texto inválido: não é um save exportado.',
  'invalid-json': 'Save corrompido (JSON inválido).',
  'invalid-shape': 'Save com formato inesperado.',
  'unsupported-version': 'Versão de save não suportada.',
};

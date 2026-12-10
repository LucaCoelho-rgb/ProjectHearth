/**
 * Serialização, migração e persistência do save.
 * Formato de export: Base64 de JSON (`SaveFile`).
 */
import type { GameState, SchemaVersion } from './state';

/** Chave usada no localStorage. */
export const SAVE_STORAGE_KEY = 'hearth.save';

/** Envelope gravado no localStorage e exportado. */
export interface SaveFile {
  schemaVersion: SchemaVersion;
  /** Epoch em ms (Date.now()) do momento do save. */
  savedAt: number;
  state: GameState;
}

/** String Base64 de um `SaveFile` em JSON. Tipo nominal para não confundir com JSON cru. */
export type ExportString = string & { readonly __brand: 'HearthExport' };

export type LoadErrorCode =
  | 'empty'
  | 'invalid-base64'
  | 'invalid-json'
  | 'invalid-shape'
  | 'unsupported-version';

export type LoadResult =
  | { ok: true; save: SaveFile }
  | { ok: false; error: LoadErrorCode };

/** Abstração do armazenamento (localStorage na UI, memória nos testes). */
export interface SaveStorage {
  read(key: string): string | null;
  write(key: string, value: string): void;
  remove(key: string): void;
}

export function serialize(state: GameState, savedAt: number): string {
  void state;
  void savedAt;
  throw new Error('Not implemented: serialize');
}

/** Faz parse, migra para o schema atual e valida a forma. */
export function deserialize(raw: string): LoadResult {
  void raw;
  throw new Error('Not implemented: deserialize');
}

/** Converte um save de qualquer versão conhecida para a atual. */
export function migrate(data: unknown): LoadResult {
  void data;
  throw new Error('Not implemented: migrate');
}

/** Valida a forma de um objeto desconhecido como SaveFile da versão atual. */
export function isSaveFile(data: unknown): data is SaveFile {
  void data;
  throw new Error('Not implemented: isSaveFile');
}

export function encodeExport(save: SaveFile): ExportString {
  void save;
  throw new Error('Not implemented: encodeExport');
}

export function decodeExport(payload: string): LoadResult {
  void payload;
  throw new Error('Not implemented: decodeExport');
}

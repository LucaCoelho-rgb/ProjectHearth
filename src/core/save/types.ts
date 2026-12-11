/** Tipos do save e do armazenamento. */
import type { GameState, SchemaVersion } from '../state';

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

/** Armazenamento em memória (testes e fallback quando não há localStorage). */
export function createMemoryStorage(initial: Record<string, string> = {}): SaveStorage {
  const data = new Map(Object.entries(initial));
  return {
    read: (key) => data.get(key) ?? null,
    write: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
  };
}

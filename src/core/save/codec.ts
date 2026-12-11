/** Gravação e leitura do save: JSON no localStorage e Base64 de JSON no export. */
import { SCHEMA_VERSION, type GameState } from '../state';
import { migrate } from './migrations';
import type { ExportString, LoadResult, SaveFile } from './types';

export function createSaveFile(state: GameState, savedAt: number): SaveFile {
  return { schemaVersion: SCHEMA_VERSION, savedAt, state };
}

export function serialize(state: GameState, savedAt: number): string {
  return JSON.stringify(createSaveFile(state, savedAt));
}

/** Faz parse, migra para o schema atual e valida a forma. */
export function deserialize(raw: string): LoadResult {
  if (raw.trim() === '') return { ok: false, error: 'empty' };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'invalid-json' };
  }
  return migrate(data);
}

export function encodeExport(save: SaveFile): ExportString {
  const bytes = new TextEncoder().encode(JSON.stringify(save));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary) as ExportString;
}

export function decodeExport(payload: string): LoadResult {
  const clean = payload.replace(/\s+/g, '');
  if (clean === '') return { ok: false, error: 'empty' };
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(clean) || clean.length % 4 !== 0) {
    return { ok: false, error: 'invalid-base64' };
  }
  let json: string;
  try {
    const binary = atob(clean);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, error: 'invalid-base64' };
  }
  return deserialize(json);
}

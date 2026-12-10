/**
 * Adaptador do localStorage para a interface `SaveStorage` do core.
 * Sem localStorage (modo privado restrito, SSR), cai para memória.
 */
import { createMemoryStorage, type SaveStorage } from '../core';

export function createBrowserStorage(): SaveStorage {
  try {
    const ls = window.localStorage;
    const probe = '__hearth_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return {
      read: (key) => ls.getItem(key),
      write: (key, value) => ls.setItem(key, value),
      remove: (key) => ls.removeItem(key),
    };
  } catch {
    console.warn('localStorage indisponível; o progresso não será mantido ao recarregar.');
    return createMemoryStorage();
  }
}

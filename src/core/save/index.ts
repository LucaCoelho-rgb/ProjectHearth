/**
 * Serialização, migração e persistência do save.
 * Formato de export: Base64 de JSON (`SaveFile`).
 */
export * from './types';
export * from './codec';
export { migrate } from './migrations';
export { saveFileSchema } from './schema';

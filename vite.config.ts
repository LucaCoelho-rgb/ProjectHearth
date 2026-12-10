/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    // O core é TypeScript puro: os testes rodam em Node, sem DOM.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});

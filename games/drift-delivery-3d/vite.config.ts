import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const studioRoot = fileURLToPath(new URL('../..', import.meta.url));

export default defineConfig({
  base: './',
  server: {
    fs: { allow: [studioRoot] },
  },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    sourcemap: false,
  },
});

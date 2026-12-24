import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    open: false,
    port: 5173
  },
  build: {
    target: 'esnext',
    outDir: 'dist'
  }
});

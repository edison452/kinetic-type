import { defineConfig } from 'vite';

export default defineConfig({
  // Use relative base so it works seamlessly on both localhost and GitHub Pages
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});

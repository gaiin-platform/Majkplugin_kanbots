/**
 * Vite Configuration for MAJK Plugin UI
 *
 * CRITICAL SETTINGS:
 * - root: 'ui' - React source lives in ui/ directory
 * - base: '' - MUST be empty string (NOT './') for MAJK iframe loading
 * - outDir: '../dist' - UI builds to dist/ alongside index.js
 * - emptyOutDir: false - Preserves index.js when building UI
 *
 * Build Process:
 * 1. tsc compiles src/index.ts -> dist/index.js
 * 2. plugin-kit generates UI hooks from dist/index.js
 * 3. vite builds UI -> dist/index.html and dist/assets/*
 *
 * Result: dist/ contains both plugin definition AND UI assets
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  root: 'ui',                    // React source is in ui/ directory
  base: '',                      // CRITICAL: Empty string for MAJK iframe loading
  server: {
    port: 3000,
    strictPort: false,
  },
  build: {
    outDir: '../dist',           // Build UI to dist/ (alongside index.js)
    assetsDir: 'assets',
    emptyOutDir: false,          // Don't delete index.js when building UI
    rollupOptions: {
      // Exclude _showcase/ from production builds
      // These are reference components for AI agents, not part of the plugin
      external: (id) => id.includes('_showcase'),
    },
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
    preserveSymlinks: true,
  },
});

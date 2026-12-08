import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  assetsInclude: ['**/*.glb'],
  plugins: [viteSingleFile()],
  build: {
    target: 'es2020',
    // Retain the last successful MP4 when rebuilding the standalone page.
    emptyOutDir: false,
  },
});

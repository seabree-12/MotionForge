import { rename } from 'node:fs/promises';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: 'name-harbor-clip-deliverable',
      async closeBundle() { await rename('dist-clip/clip.html','dist-clip/index.html'); },
    },
  ],
  build: { outDir: 'dist-clip', rollupOptions: { input: 'clip.html' } },
});

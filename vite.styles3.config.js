import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({
  plugins: [viteSingleFile()],
  build: { target: 'es2022', outDir: 'dist-styles3', chunkSizeWarningLimit: 8000, assetsInlineLimit: 100000000, rollupOptions: { input: 'styles3.html' } },
});

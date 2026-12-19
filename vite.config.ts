import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// `--mode single` gera um unico HTML (para compartilhar); o build normal gera arquivos separados (CrazyGames).
export default defineConfig(({ mode }) => ({
  base: './', assetsInclude: ['**/*.glb'],
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 4000, assetsInlineLimit: mode === 'single' ? 1e8 : 4096 },
}));

import { defineConfig } from 'viteburner';
import { resolve } from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '/src': resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
  },
  viteburner: {
    watch: [{ pattern: 'src/**/*.{js,ts}', transform: true }, { pattern: 'src/**/*.{script,txt}' }],
    download: {
      location: (file) =>
        /^\/?(stock-influence\/|darknet\/(files\/|inventory\.json$))/.test(file) ? null : `src/${file}`,
    },
    sourcemap: 'inline',
  },
});

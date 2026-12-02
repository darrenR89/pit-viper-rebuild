// Builds the audit page (site/) with Vite so it can use Pit Viper's Vue components from npm.
import { build } from 'vite';
await build({
  root: 'site', configFile: false, logLevel: 'warn', base: './',
  build: { outDir: '../.cover-dist', emptyOutDir: true, assetsDir: 'cover-assets', chunkSizeWarningLimit: 2000,
    rollupOptions: { input: { index: 'site/index.html', short: 'site/short.html' } } },
});

import { fileURLToPath } from 'node:url';
import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { singleFile, siteContent } from './scripts/vite-site.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));

/**
 * Two builds:
 * - `npm run build` (the published site, GitHub Pages): normal files in dist/, pre-rendered by
 *   scripts/prerender.mjs. GitHub Actions passes BASE_PATH (e.g. /portfolio) and SITE_URL.
 * - `npm run build:preview`: one self-contained HTML file in dist-preview/, to look at the site
 *   with a double-click (everything inlined).
 */
export default defineConfig(({ mode, isSsrBuild }) => {
  const preview = mode === 'preview';
  const base = preview ? './' : `${(process.env.BASE_PATH ?? '').replace(/\/+$/, '')}/`;
  const siteUrl = preview ? '' : (process.env.SITE_URL ?? '').replace(/\/+$/, '');

  const plugins: PluginOption[] = [react(), tailwindcss(), siteContent({ root, preview, siteUrl, base })];
  if (preview) plugins.push(singleFile());

  return {
    base,
    plugins,
    // Year of the build, for the © of the pre-rendered page (the browser then shows its own year).
    define: { __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()) },
    build: preview
      ? {
          outDir: 'dist-preview',
          copyPublicDir: false,
          target: 'es2020',
          assetsInlineLimit: Number.MAX_SAFE_INTEGER,
          cssCodeSplit: false,
          modulePreload: { polyfill: false },
          chunkSizeWarningLimit: 4000,
          rollupOptions: { output: { inlineDynamicImports: true } },
        }
      : {
          outDir: isSsrBuild ? 'dist-ssr' : 'dist',
          target: 'es2020',
          chunkSizeWarningLimit: 900,
        },
  };
});

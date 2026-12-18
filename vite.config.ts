import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

function dynamicSitemapLastmodPlugin(): Plugin {
  return {
    name: 'dynamic-sitemap-lastmod',
    closeBundle() {
      const distSitemapPath = path.resolve(import.meta.dirname, 'dist', 'sitemap.xml');
      if (fs.existsSync(distSitemapPath)) {
        const today = new Date().toISOString().slice(0, 10);
        const xml = fs.readFileSync(distSitemapPath, 'utf8');
        const updated = xml.replace(/<lastmod>[^<]+<\/lastmod>/g, `<lastmod>${today}</lastmod>`);
        fs.writeFileSync(distSitemapPath, updated, 'utf8');
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), dynamicSitemapLastmodPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

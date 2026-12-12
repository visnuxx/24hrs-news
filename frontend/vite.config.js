import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { PUBLIC_PATHS } from './src/utils/routes.js'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), {
    name: 'preview-route-metadata',
    configurePreviewServer(server) {
      // Mirror deployed extensionless page URLs when testing the built app locally.
      server.middlewares.use((request, response, next) => {
        const url = new URL(request.url, 'http://localhost');
        const path = url.pathname.replace(/\/+$/, '') || '/';
        if (PUBLIC_PATHS.includes(path)) {
          request.url = `${path === '/' ? '' : path}/index.html${url.search}`;
        } else if (!path.split('/').pop().includes('.')) {
          readFile(resolve(server.config.root, server.config.build.outDir, '404.html'))
            .then((html) => {
              response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, follow' });
              response.end(html);
            }, next);
          return;
        }
        next();
      });
    },
  }],
})

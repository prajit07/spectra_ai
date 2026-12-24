import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';
import warnings from './api/warnings.js';

function warningRoute(server) {
  server.middlewares.use('/api/warnings', warnings);
}

export default defineConfig({
  plugins: [
    tailwindcss(),
    {
      name: 'public-warning-list',
      configureServer: warningRoute,
      configurePreviewServer: warningRoute,
    },
  ],
  build: {
    rollupOptions: {
      input: {
        home: resolve('index.html'),
        ledger: resolve('ledger/index.html'),
      },
    },
  },
});

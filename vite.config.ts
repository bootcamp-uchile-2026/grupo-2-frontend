import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

const apiPort = Number(process.env.API_PORT ?? 3100);

// Levanta la API simulada de server/index.mjs, que replica el contrato de grupo-2-backend.
function mockApi(): Plugin {

  return {
    name: 'buen-origen-mock-api',
    apply: 'serve',
    async configureServer() {

      const { startApi } = await import('./server/index.mjs');

      await startApi(apiPort);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), process.env.MOCK_API === 'true' && mockApi()],
  server: {
    proxy: {
      '/api': {
        target:
          process.env.API_UPSTREAM ??
          process.env.AUTH_API_UPSTREAM ??
          'https://159.112.150.143.sslip.io',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      '/mock-api': {
        target: `http://localhost:${apiPort}`,
        rewrite: (path) => path.replace(/^\/mock-api/, ''),
      },
    },
  },
});

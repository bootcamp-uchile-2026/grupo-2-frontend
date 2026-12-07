import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

const authUpstream =
  process.env.AUTH_API_UPSTREAM ?? 'http://159.112.150.143:3004';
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
  plugins: [react(), mockApi()],
  server: {
    proxy: {
      '/api/auth/login': {
        target: authUpstream,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      '/api': {
        target: `http://localhost:${apiPort}`,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});

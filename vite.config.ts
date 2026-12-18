import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const envPort = Number((globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env?.PORT);
const port = envPort > 0 && envPort < 65536 && !isNaN(envPort) ? envPort : 5173;

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port,
    host: '0.0.0.0',
    strictPort: false,
    allowedHosts: true,
    // Local LoTW development: npx wrangler dev --config worker/wrangler.toml
    proxy: {
      '/lotw': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/lotw/, ''),
      },
    },
  },
  preview: { port: port === 5173 ? 4173 : port, host: '0.0.0.0', allowedHosts: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
  },
});

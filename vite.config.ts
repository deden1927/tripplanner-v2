import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { localSettings } from './scripts/local-config.js';

const settings = localSettings(process.env);
const host = process.env.LOCAL_FRONTEND_HOST ?? '127.0.0.1',
  port = Number(process.env.LOCAL_FRONTEND_PORT ?? 5173),
  apiPort = Number(process.env.LOCAL_API_PORT ?? 3001);

export default defineConfig({
  root: fileURLToPath(new URL('./frontend', import.meta.url)),
  plugins: [
    react(),
    {
      name: 'local-host-boundary',
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          if (
            !(request.url ?? '').startsWith('/api/') &&
            /(?:^|\/)(?:backend|tests|scripts|config|\.local|\.env[^/]*|scenarios)(?:\/|$)|packages\/(?:validator|session-runtime)|\/database\//.test(
              decodeURIComponent(request.url ?? ''),
            )
          ) {
            response.statusCode = 403;
            response.end('PRIVATE_SOURCE_FORBIDDEN');
            return;
          }
          let hostname;
          try {
            hostname = new URL('http://' + request.headers.host).hostname;
          } catch {
            response.statusCode = 403;
            response.end('LOCAL_HOST_REQUIRED');
            return;
          }
          if (![host, ...(host === '127.0.0.1' ? ['localhost'] : [])].includes(hostname)) {
            response.statusCode = 403;
            response.end('LOCAL_HOST_REQUIRED');
            return;
          }
          next();
        });
      },
    },
  ],
  server: {
    host,
    port,
    allowedHosts: [host, ...(host === '127.0.0.1' ? ['localhost'] : [])],
    strictPort: true,
    fs: {
      deny: [
        '**/backend/**',
        '**/.env*',
        '**/.local/**',
        '**/scenarios/**',
        '**/packages/validator/**',
        '**/packages/session-runtime/**',
        '**/database/**',
      ],
    },
    proxy: {
      '/api': {
        target: `http://127.0.0.1:${apiPort}`,
        changeOrigin: false,
        configure(proxy) {
          proxy.on('proxyReq', (proxyReq) => {
            proxyReq.removeHeader('x-local-proxy');
            proxyReq.removeHeader('x-qa-frontend-origin');
            if (process.env.QA_PROXY_SECRET) {
              proxyReq.setHeader('x-local-proxy', process.env.QA_PROXY_SECRET);
              proxyReq.setHeader('x-qa-frontend-origin', settings.frontendOrigin);
            }
          });
        },
      },
    },
  },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
  build: { outDir: '../dist/web', emptyOutDir: false, sourcemap: false },
});

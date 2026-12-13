import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The API serves the build at /console (ADR 0112). `pnpm dev` proxies /admin to a local API.
const api = 'http://127.0.0.1:3000';
export default defineConfig({
  base: '/console/',
  plugins: [react()],
  server: {
    proxy: {
      '/admin': {
        target: api,
        // This page's own writes carry the API's origin, so ADMIN_ORIGIN stays as it is. Any other
        // page's keep theirs and are refused: another localhost port is same-site for the cookie.
        configure: (proxy) => {
          proxy.on('proxyReq', (outgoing, incoming) => {
            if (incoming.headers.origin === `http://${incoming.headers.host ?? ''}`) {
              outgoing.setHeader('origin', api);
            }
          });
        },
      },
    },
  },
});

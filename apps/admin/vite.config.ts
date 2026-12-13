import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The API serves the build at /console (ADR 0112). `pnpm dev` proxies /admin to a local API,
// which must then be started with ADMIN_ORIGIN=http://localhost:5173.
export default defineConfig({
  base: '/console/',
  plugins: [react()],
  server: { proxy: { '/admin': 'http://127.0.0.1:3000' } },
});

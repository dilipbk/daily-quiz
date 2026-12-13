import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The API serves the build at /console (ADR 0112). `pnpm dev` proxies /admin to a local API and
// sends the API's own origin, so the API's ADMIN_ORIGIN check passes with no setting changed. The
// staff cookie is SameSite=Strict, so another site still cannot write through this proxy.
const api = 'http://127.0.0.1:3000';
export default defineConfig({
  base: '/console/',
  plugins: [react()],
  server: { proxy: { '/admin': { target: api, headers: { origin: api } } } },
});

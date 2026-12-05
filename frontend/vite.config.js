import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // Any request to /api/... is forwarded to the Node.js backend.
    proxy: { '/api': 'http://127.0.0.1:4000' },
  },
});

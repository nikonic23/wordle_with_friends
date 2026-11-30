import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development the API and sockets are proxied, so the session cookie is same-origin.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5000',
      '/socket.io': { target: 'http://localhost:5000', ws: true },
    },
  },
});

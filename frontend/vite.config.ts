import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' keeps asset paths relative, so the built site works from any folder or static host.
// In development, /api requests are forwarded to the backend on port 8080 (start it with: cd backend && npm start).
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { proxy: { '/api': 'http://localhost:8080' } }
});

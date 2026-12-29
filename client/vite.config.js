import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// O proxy envia pedidos /api para o servidor Express durante o desenvolvimento.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3001' },
  },
});

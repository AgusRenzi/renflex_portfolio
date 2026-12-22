import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

// El cálculo del cotizador vive en la API y el front lo reutiliza tal cual,
// así el precio en vivo y el que guarda la API salen de la misma función.
const quoteCalculator = fileURLToPath(new URL('../api/src/services/quoteCalculator.js', import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@quote': quoteCalculator },
  },
  server: {
    fs: { allow: ['..'] },
    // En local, /api va a la API (npm run dev en api/)
    proxy: { '/api': 'http://localhost:3000' },
  },
});

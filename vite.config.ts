import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Metaplex Core and older deps import extensionless noble/hashes v1 paths; v2 users import *.js.
    alias: [{ find: /^@noble\/hashes\/([a-z0-9_]+)$/, replacement: 'noble-hashes-v1/$1' }],
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
});

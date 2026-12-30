import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base configurable para GitHub Pages (subruta /<repo>/): el workflow de
// despliegue define VITE_BASE. Sin ella, base relativa: funciona en local
// y en cualquier hosting estático.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || './',
});

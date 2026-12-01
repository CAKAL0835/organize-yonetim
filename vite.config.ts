import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './': aynı derleme hem Electron'da (file://) hem Capacitor'da (https://localhost) çalışır.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5180, strictPort: true }
});

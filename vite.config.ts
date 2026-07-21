import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
    // Explicit HMR settings for better reliability
    hmr: {
      overlay: true,
    },
    // Watch configuration for better file change detection
    watch: {
      usePolling: false, // Set to true if file changes aren't detected on Windows
      interval: 100,
    },
  },
  // Explicit cache directory
  cacheDir: 'node_modules/.vite',
  // Build optimization
  build: {
    sourcemap: false, // Disable in dev for faster builds
  },
  // Optimize dependencies
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom'],
  },
})


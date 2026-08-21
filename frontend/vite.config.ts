import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://172.25.203.95:3000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://172.25.203.95:3000',
        changeOrigin: true,
      },
    },
  },
})

import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Cible du proxy configurable : l'adresse de l'API dépend de l'endroit où
  // elle tourne (hôte Windows, conteneur Docker, WSL dont l'IP change à chaque
  // redémarrage — c'était le point T1 du suivi de développement). Surchargeable
  // par VITE_API_PROXY_TARGET dans frontend/.env.local, sans toucher au dépôt.
  const env = loadEnv(mode, process.cwd(), '')
  const cibleApi = env.VITE_API_PROXY_TARGET || 'http://localhost:3000'

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': { target: cibleApi, changeOrigin: true },
        '/uploads': { target: cibleApi, changeOrigin: true },
      },
    },
  }
})

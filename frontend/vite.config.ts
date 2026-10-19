import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Cible du proxy configurable : l'adresse de l'API dépend de l'endroit où
  // elle tourne (hôte Windows, conteneur Docker, WSL dont l'IP change à chaque
  // redémarrage — c'était le point T1 du suivi de développement). Surchargeable
  // par VITE_API_PROXY_TARGET dans frontend/.env.local, sans toucher au dépôt.
  const env = loadEnv(mode, process.cwd(), '')
  const cibleApi = env.VITE_API_PROXY_TARGET || 'http://localhost:3000'

  return {
    plugins: [
      react(),
      // Utilitaires Tailwind du module géospatial (SIG-ASC) seulement : voir src/geospatial/sig-asc/sig-asc.css.
      tailwindcss(),
      // PWA (S14) : l'application s'installe et démarre sans réseau. Le Service
      // Worker ne met en cache que la coquille de l'application et des ressources
      // statiques ; les DONNÉES hors ligne vivent dans IndexedDB (src/offline),
      // gérées par l'application, pas par le Service Worker — c'est ce qui les
      // rend identiques dans le navigateur et dans l'APK, où le Service Worker
      // n'a pas de rôle.
      VitePWA({
        // Mise à jour sur demande de l'agent : recharger d'office en pleine
        // saisie d'une fiche ferait perdre le formulaire en cours.
        registerType: 'prompt',
        injectRegister: null, // enregistrement explicite dans main.tsx
        includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
        manifest: {
          name: 'LMASC — Liste maîtresse des ASC',
          short_name: 'LMASC',
          description: 'Plateforme nationale Community Health Worker Master List',
          lang: 'fr',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'any',
          background_color: '#fffaf0',
          theme_color: '#2a2110',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          // Le bundle (antd, recharts, xlsx, jspdf…) dépasse les 2 Mio par défaut.
          maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
          navigateFallback: '/index.html',
          // Jamais de repli sur index.html pour l'API ni les photos : une 404 doit rester une 404.
          navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              // Fonds de carte administratifs (analytique).
              urlPattern: ({ url }) => url.pathname.startsWith('/geo/'),
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'geo' },
            },
            {
              // Photos des ASCp : déjà vues, elles restent affichables hors ligne.
              urlPattern: ({ url }) => url.pathname.startsWith('/uploads/'),
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'photos', expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30 } },
            },
            {
              // Tuiles OpenStreetMap : bornées, pour ne pas remplir le stockage de l'appareil.
              urlPattern: /^https:\/\/[a-c]\.tile\.openstreetmap\.org\//,
              handler: 'CacheFirst',
              options: {
                cacheName: 'tuiles-osm',
                expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 14 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: { enabled: false },
      }),
    ],
    server: {
      proxy: {
        '/api': { target: cibleApi, changeOrigin: true },
        '/uploads': { target: cibleApi, changeOrigin: true },
      },
    },
    test: {
      environment: 'node',
      setupFiles: ['./src/offline/__tests__/setup.ts'],
      include: ['src/**/*.test.ts'],
    },
  }
})

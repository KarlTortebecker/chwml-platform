import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Emballage Android de l'application (`npm run apk`).
 *
 * L'interface est embarquée dans l'APK (webDir) et parle à l'API par son
 * adresse absolue (VITE_API_URL, voir .env.mobile). Les requêtes HTTP passent
 * par la couche native (CapacitorHttp) : la WebView affiche l'application
 * depuis https://localhost, une requête vers un autre hôte serait sinon soumise
 * au CORS du serveur, et refusée tant que cette origine n'y est pas autorisée.
 */
const config: CapacitorConfig = {
  appId: 'cm.chwml.agents',
  appName: 'CHWML',
  webDir: 'dist',
  backgroundColor: '#f9fafb',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    CapacitorHttp: { enabled: true },
  },
};

export default config;

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import './i18n'
import App from './App.tsx'
import { useMiseAJourApp } from './components/BarreConnexion'

// Service Worker : coquille de l'application disponible hors ligne. Une nouvelle
// version n'est appliquée que sur demande (bandeau dans l'application), pour ne
// pas recharger la page au milieu de la saisie d'une fiche. Dans l'APK, les
// fichiers de l'interface sont déjà embarqués : pas de Service Worker.
if (!Capacitor.isNativePlatform()) {
  const appliquerMiseAJour = registerSW({
    onNeedRefresh() {
      useMiseAJourApp.setState({ disponible: true, appliquer: () => void appliquerMiseAJour(true) })
    },
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

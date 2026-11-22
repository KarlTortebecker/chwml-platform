import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import commonFr from './locales/fr/common.json';
import layoutFr from './locales/fr/layout.json';
import authFr from './locales/fr/auth.json';
import dashboardFr from './locales/fr/dashboard.json';
import ascpFr from './locales/fr/ascp.json';
import usersFr from './locales/fr/users.json';
import rolesFr from './locales/fr/roles.json';
import demandesFr from './locales/fr/demandes.json';
import gouvernanceFr from './locales/fr/gouvernance.json';
import localitesFr from './locales/fr/localites.json';
import auditFr from './locales/fr/audit.json';
import analyticsFr from './locales/fr/analytics.json';
import syncFr from './locales/fr/sync.json';
import importFr from './locales/fr/import.json';
import formulaireFr from './locales/fr/formulaire.json';
import registresFr from './locales/fr/registres.json';
import doublonsFr from './locales/fr/doublons.json';

import commonEn from './locales/en/common.json';
import layoutEn from './locales/en/layout.json';
import authEn from './locales/en/auth.json';
import dashboardEn from './locales/en/dashboard.json';
import ascpEn from './locales/en/ascp.json';
import usersEn from './locales/en/users.json';
import rolesEn from './locales/en/roles.json';
import demandesEn from './locales/en/demandes.json';
import gouvernanceEn from './locales/en/gouvernance.json';
import localitesEn from './locales/en/localites.json';
import auditEn from './locales/en/audit.json';
import analyticsEn from './locales/en/analytics.json';
import syncEn from './locales/en/sync.json';
import importEn from './locales/en/import.json';
import formulaireEn from './locales/en/formulaire.json';
import registresEn from './locales/en/registres.json';
import doublonsEn from './locales/en/doublons.json';

// Espace de noms par domaine fonctionnel plutôt qu'un seul fichier géant,
// pour que chaque page ne charge/édite que ce qui la concerne.
export const defaultNS = 'common';
export const resources = {
  fr: {
    common: commonFr,
    layout: layoutFr,
    auth: authFr,
    dashboard: dashboardFr,
    ascp: ascpFr,
    users: usersFr,
    roles: rolesFr,
    demandes: demandesFr,
    gouvernance: gouvernanceFr,
    localites: localitesFr,
    audit: auditFr,
    analytics: analyticsFr,
    sync: syncFr,
    import: importFr,
    formulaire: formulaireFr,
    registres: registresFr,
    doublons: doublonsFr,
  },
  en: {
    common: commonEn,
    layout: layoutEn,
    auth: authEn,
    dashboard: dashboardEn,
    ascp: ascpEn,
    users: usersEn,
    roles: rolesEn,
    demandes: demandesEn,
    gouvernance: gouvernanceEn,
    localites: localitesEn,
    audit: auditEn,
    analytics: analyticsEn,
    sync: syncEn,
    import: importEn,
    formulaire: formulaireEn,
    registres: registresEn,
    doublons: doublonsEn,
  },
} as const;

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    defaultNS,
    fallbackLng: 'fr',
    supportedLngs: ['fr', 'en'],
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'chwml_lang',
    },
    interpolation: { escapeValue: false },
  });

// Lecteurs d'écran et correcteurs orthographiques suivent la langue affichée, pas celle du index.html.
const appliquerLangue = (lng: string) => {
  const en = lng.startsWith('en');
  document.documentElement.lang = en ? 'en' : 'fr';
  // Sigle de la plateforme : LMASC en français (Liste Maîtresse des Agents de Santé Communautaire), CHWML en anglais.
  document.title = en ? 'CHWML' : 'LMASC';
};
appliquerLangue(i18n.language ?? 'fr');
i18n.on('languageChanged', appliquerLangue);

export default i18n;

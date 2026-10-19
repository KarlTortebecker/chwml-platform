import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import frFR from 'antd/locale/fr_FR';
import enUS from 'antd/locale/en_US';
import { useTranslation } from 'react-i18next';
import { AppLayout } from './layouts/AppLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { AgentsListPage } from './pages/AgentsListPage';
import { AgentDetailPage } from './pages/AgentDetailPage';
import { AgentFormPage } from './pages/AgentFormPage';
import { UsersListPage } from './pages/UsersListPage';
import { RolesAdminPage } from './pages/RolesAdminPage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { AuditPage } from './pages/AuditPage';
import { DemandesPage } from './pages/DemandesPage';
import { LocalitesAdminPage } from './pages/LocalitesAdminPage';
import { GouvernanceAdminPage } from './pages/GouvernanceAdminPage';
import { DoublonsPage } from './pages/DoublonsPage';
import { ImportAgentsPage } from './pages/ImportAgentsPage';
import { FormulaireAdminPage } from './pages/FormulaireAdminPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { GeospatialPage } from './pages/GeospatialPage';
import { BRAND } from './theme/brand';
import { SynchronisationPage } from './pages/SynchronisationPage';
import { useAuthStore } from './store/auth.store';
import { demarrerSurveillanceConnexion } from './offline/connectivity';
import { demarrerSynchroAuto } from './offline/sync';

const theme = {
  token: {
    colorPrimary: BRAND.primaire,
    colorInfo: BRAND.bleu,
    colorSuccess: BRAND.vert,
    colorWarning: '#d46b08',
    colorError: BRAND.rouge,
    colorLink: BRAND.primaireTexte,
    colorLinkHover: BRAND.primaireActif,
    borderRadius: 8,
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  components: {
    // Texte sur fond jaune : le blanc passerait sous le seuil de contraste AA.
    Button: { primaryColor: BRAND.encre },
    Radio: { buttonSolidCheckedColor: BRAND.encre },
    Menu: {
      itemBg: 'transparent',
      itemColor: '#3b3321',
      itemHoverBg: 'rgba(238, 171, 20, 0.12)',
      itemHoverColor: BRAND.encre,
      itemSelectedBg: BRAND.primaireTeinte,
      itemSelectedColor: BRAND.primaireTexte,
    },
    Form: {
      labelRequiredMarkColor: BRAND.rouge,
      colorError: BRAND.rouge,
    },
  },
};

/**
 * Surveillance de la connexion et synchronisation automatique. Démarre à
 * l'ouverture de session (le jeton fait foi) et s'arrête à la déconnexion.
 */
function Amorcage() {
  const token = useAuthStore((s) => s.token);
  useEffect(() => demarrerSurveillanceConnexion(), []);
  useEffect(() => {
    if (!token) return;
    return demarrerSynchroAuto();
  }, [token]);
  return null;
}

export default function App() {
  const { i18n } = useTranslation();
  const antdLocale = i18n.language?.startsWith('en') ? enUS : frFR;

  return (
    <ConfigProvider theme={theme} locale={antdLocale}>
      <Amorcage />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="agents" element={<AgentsListPage />} />
            <Route path="agents/new" element={<AgentFormPage />} />
            <Route path="agents/:id/edit" element={<AgentFormPage />} />
            <Route path="agents/:id" element={<AgentDetailPage />} />
            <Route path="utilisateurs" element={<UsersListPage />} />
            <Route path="admin/roles" element={<RolesAdminPage />} />
            <Route path="admin/localites" element={<LocalitesAdminPage />} />
            <Route path="admin/gouvernance" element={<GouvernanceAdminPage />} />
            <Route path="demandes" element={<DemandesPage />} />
            <Route path="doublons" element={<DoublonsPage />} />
            <Route path="import-agents" element={<ImportAgentsPage />} />
            <Route path="admin/formulaire" element={<FormulaireAdminPage />} />
            <Route path="analytique" element={<AnalyticsPage />} />
            <Route path="geospatial" element={<GeospatialPage />} />
            <Route path="synchronisation" element={<SynchronisationPage />} />
            <Route path="audit" element={<AuditPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

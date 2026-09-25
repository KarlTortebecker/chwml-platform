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
import { AnalyticsPage } from './pages/AnalyticsPage';
import { BRAND } from './theme/brand';
import { SynchronisationPage } from './pages/SynchronisationPage';
import { useAuthStore } from './store/auth.store';
import { demarrerSurveillanceConnexion } from './offline/connectivity';
import { demarrerSynchroAuto } from './offline/sync';

const theme = {
  token: {
    colorPrimary: BRAND.vert,
    colorInfo: BRAND.bleu,
    colorSuccess: BRAND.vert,
    colorWarning: BRAND.jauneFonce,
    colorError: BRAND.rouge,
    colorLink: BRAND.bleuFonce,
    borderRadius: 8,
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  components: {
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
            <Route path="analytique" element={<AnalyticsPage />} />
            <Route path="synchronisation" element={<SynchronisationPage />} />
            <Route path="audit" element={<AuditPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

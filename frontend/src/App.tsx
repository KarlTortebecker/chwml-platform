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
import { FormationsPage } from './pages/FormationsPage';
import { IncidentsPage } from './pages/IncidentsPage';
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
            <Route path="dashboard" element={<ProtectedRoute permission="ASCP_STATS_READ"><DashboardPage /></ProtectedRoute>} />
            <Route path="agents" element={<ProtectedRoute permission="ASCP_READ"><AgentsListPage /></ProtectedRoute>} />
            <Route path="agents/new" element={<ProtectedRoute permission="ASCP_CREATE"><AgentFormPage /></ProtectedRoute>} />
            <Route path="agents/:id/edit" element={<ProtectedRoute permission="ASCP_UPDATE"><AgentFormPage /></ProtectedRoute>} />
            <Route path="agents/:id" element={<ProtectedRoute permission="ASCP_READ"><AgentDetailPage /></ProtectedRoute>} />
            <Route path="utilisateurs" element={<ProtectedRoute permission="USER_READ"><UsersListPage /></ProtectedRoute>} />
            <Route path="admin/roles" element={<ProtectedRoute permission="ROLE_MANAGE"><RolesAdminPage /></ProtectedRoute>} />
            <Route path="admin/localites" element={<ProtectedRoute permission="REFERENTIEL_MANAGE"><LocalitesAdminPage /></ProtectedRoute>} />
            <Route path="admin/gouvernance" element={<ProtectedRoute permission="ROLE_MANAGE"><GouvernanceAdminPage /></ProtectedRoute>} />
            <Route path="admin/formations" element={<ProtectedRoute permission="FORMATION_READ"><FormationsPage /></ProtectedRoute>} />
            <Route path="admin/incidents" element={<ProtectedRoute permission="INCIDENT_READ"><IncidentsPage /></ProtectedRoute>} />
            <Route path="demandes" element={<ProtectedRoute permission="DEMANDE_READ"><DemandesPage /></ProtectedRoute>} />
            <Route path="doublons" element={<ProtectedRoute permission="DOUBLON_READ"><DoublonsPage /></ProtectedRoute>} />
            <Route path="import-agents" element={<ProtectedRoute permission="ASCP_IMPORT"><ImportAgentsPage /></ProtectedRoute>} />
            <Route path="admin/formulaire" element={<ProtectedRoute permission="FORMULAIRE_MANAGE"><FormulaireAdminPage /></ProtectedRoute>} />
            <Route path="analytique" element={<ProtectedRoute permission="ASCP_STATS_READ"><AnalyticsPage /></ProtectedRoute>} />
            <Route path="geospatial" element={<ProtectedRoute permission="ASCP_STATS_READ"><GeospatialPage /></ProtectedRoute>} />
            <Route path="synchronisation" element={<SynchronisationPage />} />
            <Route path="audit" element={<ProtectedRoute permission="AUDIT_READ"><AuditPage /></ProtectedRoute>} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

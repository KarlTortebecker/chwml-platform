import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import frFR from 'antd/locale/fr_FR';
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

const theme = {
  token: {
    colorPrimary: '#0d4f3c',
    colorError: '#e03131',
    borderRadius: 8,
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  components: {
    Form: {
      labelRequiredMarkColor: '#e03131',
      colorError: '#e03131',
    },
  },
};

export default function App() {
  return (
    <ConfigProvider theme={theme} locale={frFR}>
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
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

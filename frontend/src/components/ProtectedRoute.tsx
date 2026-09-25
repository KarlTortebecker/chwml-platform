import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore, type Role } from '../store/auth.store';

interface Props {
  children: React.ReactNode;
  roles?: Role[];
}

export function ProtectedRoute({ children, roles }: Props) {
  const { user, token } = useAuthStore();
  const location = useLocation();

  // Jeton expiré et retiré : on redemande la connexion (la file hors ligne est conservée).
  if (!user || !token) return <Navigate to="/login" replace />;

  if (user.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  if (roles && !roles.some((r) => user.roles.includes(r))) {
    return <Navigate to="/403" replace />;
  }
  return <>{children}</>;
}

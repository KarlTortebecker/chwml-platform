import { Navigate } from 'react-router-dom';
import { useAuthStore, type Role } from '../store/auth.store';

interface Props {
  children: React.ReactNode;
  roles?: Role[];
}

export function ProtectedRoute({ children, roles }: Props) {
  const { user } = useAuthStore();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.some((r) => user.roles.includes(r))) {
    return <Navigate to="/403" replace />;
  }
  return <>{children}</>;
}

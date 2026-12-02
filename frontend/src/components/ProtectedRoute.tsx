import { Navigate, useLocation } from 'react-router-dom';
import { Result } from 'antd';
import { useTranslation } from 'react-i18next';
import { useAuthStore, type PermissionCode, type Role } from '../store/auth.store';
import { cleCourante } from '../offline/chiffrement';
import { useChiffrement } from '../offline/deverrouillage';
import { DeverrouillageHorsLigne } from './DeverrouillageHorsLigne';

interface Props {
  children: React.ReactNode;
  roles?: Role[];
  /**
   * Permission exigée pour afficher l'écran : sans elle, l'écran s'ouvrirait par son adresse même si le menu le cache
   * (l'API refuserait ensuite les actions, mais l'utilisateur verrait un écran vide ou trompeur).
   */
  permission?: PermissionCode;
}

export function ProtectedRoute({ children, roles, permission }: Props) {
  const { user, token, hasPermission } = useAuthStore();
  const location = useLocation();
  const { t } = useTranslation('common');
  const etatChiffrement = useChiffrement((s) => s.etat);

  // Jeton expiré et retiré : on redemande la connexion (la file hors ligne est conservée).
  if (!user || !token) return <Navigate to="/login" replace />;

  // Copie locale chiffrée : le mot de passe est redemandé tant que la clé n'est pas en mémoire.
  if (etatChiffrement !== 'deverrouille' || cleCourante()?.userId !== user.id)
    return <DeverrouillageHorsLigne />;

  if (user.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  if (roles && !roles.some((r) => user.roles.includes(r))) {
    return <Navigate to="/403" replace />;
  }
  if (permission && !hasPermission(permission)) {
    return <Result status="403" title="403" subTitle={t('forbidden')} />;
  }
  return <>{children}</>;
}

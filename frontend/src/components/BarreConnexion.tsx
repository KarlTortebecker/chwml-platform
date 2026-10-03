import { Alert, Badge, Button, Spin } from 'antd';
import { CloudSyncOutlined, DisconnectOutlined, LoadingOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useConnectivite } from '../offline/connectivity';
import { useOperations } from '../offline/outbox';
import { useSynchro } from '../offline/sync';
import { useAuthStore } from '../store/auth.store';
import { create } from 'zustand';
import { BRAND } from '../theme/brand';

/** Nouvelle version de l'application prête (Service Worker en attente) : posée par `main.tsx`. */
export const useMiseAJourApp = create<{ disponible: boolean; appliquer: (() => void) | null }>(() => ({
  disponible: false,
  appliquer: null,
}));

/** Pastille de l'en-tête : état de la connexion, nombre de saisies en attente, accès à la page de synchronisation. */
export function BarreConnexion({ compact }: { compact?: boolean }) {
  const { t } = useTranslation('sync');
  const navigate = useNavigate();
  const enLigne = useConnectivite((s) => s.enLigne);
  const enCours = useSynchro((s) => s.enCours);
  const userId = useAuthStore((s) => s.user?.id);
  const enAttente = useOperations(userId).length;

  const libelle = enCours ? t('status.syncing') : enLigne ? t('status.online') : t('status.offline');
  const couleur = enLigne ? BRAND.vert : '#d97706';

  return (
    <Badge count={enAttente} size="small" color="#d97706" offset={[-2, 4]}>
      <Button
        type="text"
        onClick={() => navigate('/synchronisation')}
        aria-label={`${libelle}${enAttente ? ` — ${t('status.pending', { count: enAttente })}` : ''}`}
        style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px', height: 36 }}
      >
        {enCours ? (
          <Spin indicator={<LoadingOutlined spin style={{ fontSize: 16, color: couleur }} />} />
        ) : enLigne ? (
          <CloudSyncOutlined style={{ fontSize: 18, color: couleur }} />
        ) : (
          <DisconnectOutlined style={{ fontSize: 18, color: couleur }} />
        )}
        {!compact && <span style={{ fontSize: 13, color: couleur, fontWeight: 600 }}>{libelle}</span>}
      </Button>
    </Badge>
  );
}

/** Bandeaux globaux : session expirée avec des saisies en attente, nouvelle version de l'application. */
export function BandeauxGlobaux() {
  const { t } = useTranslation('sync');
  const sessionExpiree = useSynchro((s) => s.sessionExpiree);
  const { disponible, appliquer } = useMiseAJourApp();

  const seReconnecter = () => {
    // Le jeton seul est retiré : l'identité reste, et avec elle la propriété de la file d'attente.
    localStorage.removeItem('chwml_token');
    window.location.href = '/login';
  };

  return (
    <>
      {sessionExpiree && (
        <Alert
          type="warning" showIcon banner
          message={t('sessionExpired.message')}
          description={t('sessionExpired.description')}
          action={<Button size="small" type="primary" onClick={seReconnecter}>{t('sessionExpired.action')}</Button>}
        />
      )}
      {disponible && appliquer && (
        <Alert
          type="info" showIcon banner
          message={t('update.message')}
          action={<Button size="small" onClick={appliquer}>{t('update.action')}</Button>}
        />
      )}
    </>
  );
}

import { useState } from 'react';
import { Alert, Button, Card, Form, Input, Popconfirm, Space, Typography } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../store/auth.store';
import {
  abandonnerDonneesLocales,
  deverrouiller,
  ouvrirAvecAncienMotDePasse,
  useChiffrement,
} from '../offline/deverrouillage';

const { Title, Paragraph } = Typography;

/**
 * Écran qui redemande le mot de passe pour rouvrir la copie locale chiffrée (après un rechargement ou la fermeture
 * de l'onglet), ou l'ancien mot de passe quand il a changé alors que des saisies attendaient d'être envoyées.
 */
export function DeverrouillageHorsLigne() {
  const { t } = useTranslation('sync');
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const etat = useChiffrement((s) => s.etat);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const ancien = etat === 'ancien-mot-de-passe';
  if (!user) return null;

  const valider = async ({ motDePasse }: { motDePasse: string }) => {
    setErreur(null);
    setEnCours(true);
    try {
      if (ancien) {
        if (!(await ouvrirAvecAncienMotDePasse(user.id, motDePasse))) setErreur(t('unlock.incorrect'));
        return;
      }
      const r = await deverrouiller(user.id, motDePasse);
      if (r === 'incorrect') setErreur(t('unlock.incorrect'));
      if (r === 'sans-trousseau') setErreur(t('unlock.reconnect'));
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 16 }}>
      <Card style={{ maxWidth: 440, width: '100%' }}>
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Title level={4} style={{ margin: 0 }}>
            <LockOutlined /> {t(ancien ? 'unlock.titleOld' : 'unlock.title')}
          </Title>
          <Paragraph type="secondary" style={{ margin: 0 }}>
            {t(ancien ? 'unlock.descriptionOld' : 'unlock.description')}
          </Paragraph>
          {erreur && <Alert type="error" showIcon message={erreur} />}
          <Form layout="vertical" onFinish={valider}>
            <Form.Item
              name="motDePasse"
              label={t(ancien ? 'unlock.oldPassword' : 'unlock.password')}
              rules={[{ required: true }]}
            >
              <Input.Password autoFocus autoComplete="current-password" />
            </Form.Item>
            <Space wrap>
              <Button type="primary" htmlType="submit" loading={enCours}>
                {t('unlock.submit')}
              </Button>
              {ancien && (
                <Popconfirm
                  title={t('unlock.discardConfirm')}
                  okText={t('unlock.discard')}
                  cancelText={t('unlock.cancel')}
                  onConfirm={() => void abandonnerDonneesLocales(user.id)}
                >
                  <Button danger>{t('unlock.discard')}</Button>
                </Popconfirm>
              )}
              <Button type="link" onClick={logout}>
                {t('unlock.logout')}
              </Button>
            </Space>
          </Form>
        </Space>
      </Card>
    </div>
  );
}

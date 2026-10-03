import { Button, Card, Empty, Pagination, Skeleton, Space, Tag, Typography } from 'antd';
import { EditOutlined, EyeOutlined, PhoneOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { Ascp } from '../store/agents.store';
import { BRAND } from '../theme/brand';
import { COULEUR_STATUT, statutDe } from '../utils/validationAscp';

const { Text } = Typography;

interface Props {
  data: Ascp[];
  loading: boolean;
  total: number;
  page: number;
  limit: number;
  onPage: (page: number, limit: number) => void;
  onOpen: (id: string) => void;
  onEdit?: (id: string) => void;
}

/**
 * La liste des ASCp sur téléphone : un tableau de sept colonnes défile
 * latéralement et n'offre que des cibles minuscules ; une carte par fiche
 * montre l'essentiel, garde des cibles tactiles de 44 px et un numéro cliquable
 * pour appeler l'agent depuis le terrain.
 */
export function ListeCartesAscp({ data, loading, total, page, limit, onPage, onOpen, onEdit }: Props) {
  const { t } = useTranslation('ascp');

  if (loading && !data.length) return <Skeleton active paragraph={{ rows: 6 }} />;
  if (!data.length) return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />;

  return (
    <div>
      <Space direction="vertical" size={10} style={{ width: '100%' }}>
        {data.map((a) => {
          const adresse = (a.adresse as { region?: string; departement?: string } | undefined) ?? {};
          const enAttente = (a as { _pending?: number })._pending === 1;
          const lieu = [adresse.departement, adresse.region].filter(Boolean).join(' · ');
          const telephone = typeof a.telephone === 'string' && !a.telephone.startsWith('•') ? a.telephone : null;
          return (
            <Card
              key={a.id}
              size="small"
              hoverable
              onClick={() => onOpen(a.id)}
              style={{ borderRadius: 12, border: '1px solid #f3f4f6', opacity: loading ? 0.6 : 1 }}
              styles={{ body: { padding: 14 } }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, color: '#111827', fontSize: 15, overflowWrap: 'anywhere' }}>
                    {a.nomComplet ?? a.prenom}
                  </div>
                  <Text code style={{ fontSize: 12, color: BRAND.primaireTexte }}>{a.codeAscp ?? '—'}</Text>
                </div>
                <Tag
                  color={a.statutFonctionnel === 'ACTIF' ? 'green' : a.statutFonctionnel === 'DECEDE' ? 'red' : 'gold'}
                  style={{ borderRadius: 20, margin: 0, flexShrink: 0 }}
                >
                  {a.statutFonctionnel}
                </Tag>
              </div>

              {lieu && <div style={{ fontSize: 13, color: '#6b7280', marginTop: 6 }}>{lieu}</div>}

              <Space size={6} wrap style={{ marginTop: 8 }}>
                {a.sexe && <Tag style={{ margin: 0 }}>{a.sexe === 'MASCULIN' ? '♂' : '♀'}</Tag>}
                <Tag color={COULEUR_STATUT[statutDe(a)]} style={{ margin: 0, borderRadius: 20 }}>
                  {t(`options.statutValidation.${statutDe(a)}`)}
                </Tag>
                {enAttente && <Tag color="gold" style={{ margin: 0 }}>{t('list.offline.pendingTag')}</Tag>}
              </Space>

              <div
                style={{ display: 'flex', gap: 8, marginTop: 10 }}
                onClick={(e) => e.stopPropagation()}
              >
                {telephone && (
                  <Button size="middle" icon={<PhoneOutlined />} href={`tel:${telephone.replace(/\s/g, '')}`} style={{ flex: 1, minHeight: 40 }}>
                    {telephone}
                  </Button>
                )}
                <Button size="middle" icon={<EyeOutlined />} onClick={() => onOpen(a.id)} style={{ minHeight: 40 }} aria-label={t('list.actionsTooltip.view')} />
                {onEdit && (
                  <Button size="middle" icon={<EditOutlined />} onClick={() => onEdit(a.id)} style={{ minHeight: 40 }} aria-label={t('list.actionsTooltip.edit')} />
                )}
              </div>
            </Card>
          );
        })}
      </Space>

      <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
        <Pagination
          simple
          current={page}
          pageSize={limit}
          total={total}
          showSizeChanger={false}
          onChange={(p) => onPage(p, limit)}
        />
      </div>
    </div>
  );
}

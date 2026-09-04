import { useCallback, useEffect, useState } from 'react';
import { Card, Collapse, Empty, Pagination, Skeleton, Tag, Timeline, Typography } from 'antd';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { api } from '../lib/api';
import { DiffAvantApres, libelleChamp } from './DiffAvantApres';

const { Text } = Typography;

type TypeActionAudit =
  | 'CREATION'
  | 'MODIFICATION'
  | 'VALIDATION'
  | 'REJET'
  | 'CHANGEMENT_STATUT'
  | 'SUPPRESSION_LOGIQUE';

interface UtilisateurBref {
  id: string;
  email: string;
  nomComplet: string;
}

interface LigneHistorique {
  id: string;
  action: TypeActionAudit;
  horodatage: string;
  utilisateur: UtilisateurBref | null;
  champsModifies: string[];
  anciennesValeurs: Record<string, unknown> | null;
  nouvellesValeurs: Record<string, unknown> | null;
  entiteSource?: string | null;
}

const COULEURS_ACTIONS: Record<TypeActionAudit, string> = {
  CREATION: 'green',
  MODIFICATION: 'blue',
  VALIDATION: 'cyan',
  REJET: 'red',
  CHANGEMENT_STATUT: 'purple',
  SUPPRESSION_LOGIQUE: 'default',
};

/**
 * Historique complet d'une fiche ASCp (§10, exigence obligatoire :
 * « conserver l'historique complet des modifications d'un profil ASC »).
 * Alimenté par GET /ascp/:id/historique, qui lit la table d'audit dédiée
 * `ascp_audit_log` — y compris les entités liées (contrat, catégories,
 * activités…), signalées par `entiteSource`.
 */
export function HistoriqueAscp({ ascpId }: { ascpId: string }) {
  const { t } = useTranslation('audit');
  const [lignes, setLignes] = useState<LigneHistorique[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [isLoading, setIsLoading] = useState(true);
  const [erreur, setErreur] = useState(false);

  const charger = useCallback(async () => {
    setIsLoading(true);
    setErreur(false);
    try {
      const { data } = await api.get(`/ascp/${ascpId}/historique`, {
        params: { page, limit },
      });
      setLignes(data.data);
      setTotal(data.total);
    } catch {
      setErreur(true);
      setLignes([]);
      setTotal(0);
    } finally {
      setIsLoading(false);
    }
  }, [ascpId, page, limit]);

  useEffect(() => {
    charger();
  }, [charger]);

  if (isLoading) return <Skeleton active paragraph={{ rows: 6 }} />;

  if (erreur) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={t('history.unavailable')}
      />
    );
  }

  if (lignes.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description={t('history.empty')}
      />
    );
  }

  return (
    <Card
      style={{ borderRadius: 12, border: '1px solid #f3f4f6' }}
      styles={{ body: { padding: 24 } }}
    >
      <Timeline
        items={lignes.map((ligne) => {
          const couleur = COULEURS_ACTIONS[ligne.action] ?? 'default';
          const libelleAction = t(`history.action.${ligne.action}`, ligne.action);
          return {
            color: couleur === 'default' ? 'gray' : couleur,
            children: (
              <div style={{ paddingBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Tag color={couleur} style={{ margin: 0 }}>{libelleAction}</Tag>
                  {ligne.entiteSource && ligne.entiteSource !== 'Ascp' && (
                    <Tag style={{ margin: 0 }}>{ligne.entiteSource}</Tag>
                  )}
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {dayjs(ligne.horodatage).format('DD/MM/YYYY à HH:mm')}
                  </Text>
                </div>

                <div style={{ fontSize: 13, marginTop: 4 }}>
                  {ligne.utilisateur ? (
                    <>
                      {t('history.byPrefix')}{' '}
                      <Text strong>{ligne.utilisateur.nomComplet || ligne.utilisateur.email}</Text>
                    </>
                  ) : (
                    <Text type="secondary">{t('history.unknownAuthor')}</Text>
                  )}
                </div>

                {ligne.champsModifies?.length > 0 && (
                  <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>
                    {t('history.fieldsChanged', {
                      count: ligne.champsModifies.length,
                      list: ligne.champsModifies.slice(0, 4).map(libelleChamp).join(', '),
                    })}
                    {ligne.champsModifies.length > 4 && '…'}
                  </div>
                )}

                <Collapse
                  ghost
                  size="small"
                  style={{ marginTop: 4, marginLeft: -12 }}
                  items={[
                    {
                      key: 'diff',
                      label: <span style={{ fontSize: 12 }}>{t('history.viewDiff')}</span>,
                      children: (
                        <DiffAvantApres
                          avant={ligne.anciennesValeurs}
                          apres={ligne.nouvellesValeurs}
                          champs={ligne.champsModifies}
                          masquerAvant={ligne.action === 'CREATION'}
                        />
                      ),
                    },
                  ]}
                />
              </div>
            ),
          };
        })}
      />

      {total > limit && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
          <Pagination
            current={page}
            pageSize={limit}
            total={total}
            showSizeChanger
            pageSizeOptions={['10', '20', '50', '100']}
            showTotal={(tot, [d, f]) => t('common:table.total', { from: d, to: f, total: tot })}
            onChange={(p, l) => { setPage(p); setLimit(l); }}
          />
        </div>
      )}
    </Card>
  );
}

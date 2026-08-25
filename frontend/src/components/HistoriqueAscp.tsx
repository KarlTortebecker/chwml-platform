import { useCallback, useEffect, useState } from 'react';
import { Card, Collapse, Empty, Pagination, Skeleton, Tag, Timeline, Typography } from 'antd';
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

const ACTIONS: Record<TypeActionAudit, { libelle: string; couleur: string }> = {
  CREATION: { libelle: 'Création de la fiche', couleur: 'green' },
  MODIFICATION: { libelle: 'Modification', couleur: 'blue' },
  VALIDATION: { libelle: 'Validation', couleur: 'cyan' },
  REJET: { libelle: 'Rejet', couleur: 'red' },
  CHANGEMENT_STATUT: { libelle: 'Changement de statut', couleur: 'purple' },
  SUPPRESSION_LOGIQUE: { libelle: 'Désactivation', couleur: 'default' },
};

const metaAction = (action: TypeActionAudit) =>
  ACTIONS[action] ?? { libelle: action, couleur: 'default' };

/**
 * Historique complet d'une fiche ASCp (§10, exigence obligatoire :
 * « conserver l'historique complet des modifications d'un profil ASC »).
 * Alimenté par GET /ascp/:id/historique, qui lit la table d'audit dédiée
 * `ascp_audit_log` — y compris les entités liées (contrat, catégories,
 * activités…), signalées par `entiteSource`.
 */
export function HistoriqueAscp({ ascpId }: { ascpId: string }) {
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
        description="Historique indisponible pour le moment"
      />
    );
  }

  if (lignes.length === 0) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="Aucun mouvement enregistré sur cette fiche"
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
          const meta = metaAction(ligne.action);
          return {
            color: meta.couleur === 'default' ? 'gray' : meta.couleur,
            children: (
              <div style={{ paddingBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Tag color={meta.couleur} style={{ margin: 0 }}>{meta.libelle}</Tag>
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
                      Par <Text strong>{ligne.utilisateur.nomComplet || ligne.utilisateur.email}</Text>
                    </>
                  ) : (
                    <Text type="secondary">Auteur non identifié (opération système)</Text>
                  )}
                </div>

                {ligne.champsModifies?.length > 0 && (
                  <div style={{ fontSize: 12, color: '#6b7280', marginTop: 4 }}>
                    {ligne.champsModifies.length} champ
                    {ligne.champsModifies.length > 1 ? 's' : ''} :{' '}
                    {ligne.champsModifies.slice(0, 4).map(libelleChamp).join(', ')}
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
                      label: <span style={{ fontSize: 12 }}>Voir le détail avant / après</span>,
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
            showTotal={(t, [d, f]) => `${d}–${f} sur ${t}`}
            onChange={(p, l) => { setPage(p); setLimit(l); }}
          />
        </div>
      )}
    </Card>
  );
}

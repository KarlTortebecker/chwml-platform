import { useEffect, useState } from 'react';
import { Card, Col, Empty, Row, Skeleton, Statistic, Typography } from 'antd';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { SERIE_CATEGORIELLE } from '../theme/brand';
import { type OptionChamp, type TypeChamp, libelleOption } from '../utils/champsPersonnalises';

const { Text } = Typography;

interface IndicateurChamp {
  cle: string;
  libelle: string;
  libelleEn: string | null;
  type: TypeChamp;
  options: OptionChamp[];
  total: number;
  renseignes: number;
  repartition?: { valeur: string; count: number }[];
  statistiques?: { somme: number; moyenne: number; minimum: number; maximum: number };
}

interface Props {
  /** Filtres géographiques du tableau de bord, passés tels quels au serveur. */
  filtres?: Record<string, string | undefined>;
}

/**
 * Indicateurs des champs ajoutés au formulaire et « destinés au reporting »
 * (décision DOSTS du 07/10/2026). Rien n'est à développer quand l'administrateur
 * en ajoute un : il apparaît ici dès qu'il est marqué pour le reporting.
 */
export function ChampsReporting({ filtres }: Props) {
  const { t, i18n } = useTranslation('formulaire');
  const [indicateurs, setIndicateurs] = useState<IndicateurChamp[] | null>(null);

  useEffect(() => {
    let annule = false;
    api
      .get<IndicateurChamp[]>('/ascp/analytics/champs', { params: filtres })
      .then(({ data }) => { if (!annule) setIndicateurs(data); })
      .catch(() => { if (!annule) setIndicateurs([]); });
    return () => { annule = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(filtres)]);

  if (indicateurs === null) return <Skeleton active />;
  if (!indicateurs.length) return null;

  const enAnglais = i18n.language.toLowerCase().startsWith('en');
  const libelleValeur = (c: IndicateurChamp, valeur: string) => {
    if (c.type === 'OUI_NON') return valeur === 'true' ? t('fill.yes') : t('fill.no');
    const option = c.options.find((o) => o.valeur === valeur);
    return option ? libelleOption(option, i18n.language) : valeur;
  };

  return (
    <>
      <Typography.Title level={4} style={{ margin: '24px 0 12px' }}>{t('reporting.title')}</Typography.Title>
      <Row gutter={[16, 16]}>
        {indicateurs.map((c) => {
          const titre = enAnglais && c.libelleEn ? c.libelleEn : c.libelle;
          const donnees = (c.repartition ?? []).map((r) => ({ nom: libelleValeur(c, r.valeur), count: r.count }));
          return (
            <Col xs={24} lg={12} key={c.cle}>
              <Card
                title={titre}
                extra={<Text type="secondary">{t('reporting.filled', { n: c.renseignes, total: c.total })}</Text>}
                style={{ height: '100%' }}
              >
                {c.statistiques ? (
                  c.renseignes ? (
                    <Row gutter={16}>
                      {(['somme', 'moyenne', 'minimum', 'maximum'] as const).map((k) => (
                        <Col span={12} key={k} style={{ marginBottom: 12 }}>
                          <Statistic
                            title={t(`reporting.stats.${k}`)}
                            value={c.statistiques![k]}
                            precision={k === 'moyenne' ? 2 : 0}
                          />
                        </Col>
                      ))}
                    </Row>
                  ) : (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('reporting.empty')} />
                  )
                ) : donnees.length ? (
                  <ResponsiveContainer width="100%" height={Math.max(160, donnees.length * 36 + 40)}>
                    <BarChart data={donnees} layout="vertical" margin={{ left: 8, right: 16 }}>
                      <XAxis type="number" allowDecimals={false} />
                      <YAxis type="category" dataKey="nom" width={150} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" name={t('reporting.agents')} radius={[0, 4, 4, 0]}>
                        {donnees.map((_, i) => <Cell key={i} fill={SERIE_CATEGORIELLE[i % SERIE_CATEGORIELLE.length]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('reporting.empty')} />
                )}
              </Card>
            </Col>
          );
        })}
      </Row>
    </>
  );
}

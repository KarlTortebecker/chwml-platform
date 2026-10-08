import { useEffect, useState } from 'react';
import { Row, Col, Card, Select, Typography, Skeleton, Grid, Button, Alert } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, Legend,
} from 'recharts';
import { useTranslation } from 'react-i18next';
import { BRAND, SERIE_CATEGORIELLE } from '../theme/brand';
import { useAnalyticsStore } from '../store/analytics.store';
import { CarteChoroplete, carteDisponiblePour } from '../components/CarteChoroplete';
import { ChampsReporting } from '../components/ChampsReporting';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const COULEURS = SERIE_CATEGORIELLE;

const NIVEAUX_GEO = ['region', 'departement', 'district', 'arrondissement', 'aireSante'] as const;
const PERIODES = ['mois', 'trimestre', 'annee'] as const;
const TYPES_CONTRAT = ['PERMANENT', 'TEMPORAIRE'] as const;
const CATEGORIES = [
  'ASCP', 'ACCRA', 'APS', 'PERE_EDUCATEUR', 'MERE_NAVIGATEUR', 'RELAIS_COMMUNAUTAIRE', 'AUTRE',
] as const;

/** Bloc générique graphique en barres + repli skeleton/vide, pour ne pas répéter la même charpente 5 fois. */
function BlocGraphique({
  titre, sousTitre, donnees, cleAxeX, barres, hauteur = 240, vertical = false, isLoading,
}: {
  titre: string;
  sousTitre: string;
  donnees: unknown[] | undefined;
  cleAxeX: string;
  barres: { dataKey: string; nom: string; couleur?: string }[];
  hauteur?: number;
  vertical?: boolean;
  isLoading: boolean;
}) {
  const { t } = useTranslation('analytics');
  return (
    <Card
      title={<span style={{ fontWeight: 600 }}>{titre}</span>}
      extra={<Text type="secondary" style={{ fontSize: 12 }}>{sousTitre}</Text>}
      style={{ borderRadius: 12, border: '1px solid #f3f4f6', height: '100%' }}
    >
      {isLoading ? (
        <Skeleton active />
      ) : donnees && donnees.length > 0 ? (
        <ResponsiveContainer width="100%" height={hauteur}>
          <BarChart
            data={donnees}
            layout={vertical ? 'vertical' : 'horizontal'}
            margin={{ top: 0, right: 12, left: vertical ? 80 : -20, bottom: 0 }}
          >
            {vertical ? (
              <>
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey={cleAxeX} tick={{ fontSize: 11 }} width={160} />
              </>
            ) : (
              <>
                <XAxis dataKey={cleAxeX} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
              </>
            )}
            <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 12 }} />
            {barres.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
            {barres.map((b, i) => (
              <Bar key={b.dataKey} dataKey={b.dataKey} name={b.nom} radius={[4, 4, 0, 0]} fill={b.couleur ?? COULEURS[i]}>
                {barres.length === 1 && (donnees as Record<string, unknown>[]).map((_, idx) => (
                  <Cell key={idx} fill={COULEURS[idx % COULEURS.length]} />
                ))}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <div style={{ padding: '32px 0', textAlign: 'center', color: '#9ca3af' }}>{t('noData')}</div>
      )}
    </Card>
  );
}

/**
 * Bloc géo (indicateurs 1, 2, 6) : carte choroplèthe quand le fond de carte
 * existe pour `niveauGeo` (région, département — voir CarteChoroplete),
 * sinon repli en barres (district/arrondissement/aire de santé, sans
 * polygones disponibles dans ce dépôt).
 */
function BlocGeo({
  titre, sousTitre, donnees, niveauGeo, isLoading, onSelectionnerRegion,
}: {
  titre: string;
  sousTitre: string;
  donnees: { label: string; count: number }[] | undefined;
  niveauGeo: string;
  isLoading: boolean;
  onSelectionnerRegion?: (label: string) => void;
}) {
  const { t } = useTranslation('analytics');
  return (
    <Card
      title={<span style={{ fontWeight: 600 }}>{titre}</span>}
      extra={<Text type="secondary" style={{ fontSize: 12 }}>{sousTitre}</Text>}
      style={{ borderRadius: 12, border: '1px solid #f3f4f6', height: '100%' }}
    >
      {carteDisponiblePour(niveauGeo) ? (
        <CarteChoroplete
          donnees={donnees}
          niveauGeo={niveauGeo}
          isLoading={isLoading}
          onSelectionner={niveauGeo === 'region' ? onSelectionnerRegion : undefined}
        />
      ) : (
        <BlocGraphiqueContenu donnees={donnees} cleAxeX="label" barres={[{ dataKey: 'count', nom: t('charts.tooltipCount') }]} isLoading={isLoading} />
      )}
    </Card>
  );
}

/** Contenu seul de BlocGraphique (sans la Card), réutilisé par BlocGeo pour le repli sans fond de carte. */
function BlocGraphiqueContenu({
  donnees, cleAxeX, barres, hauteur = 240, vertical = false, isLoading,
}: {
  donnees: unknown[] | undefined;
  cleAxeX: string;
  barres: { dataKey: string; nom: string; couleur?: string }[];
  hauteur?: number;
  vertical?: boolean;
  isLoading: boolean;
}) {
  const { t } = useTranslation('analytics');
  if (isLoading) return <Skeleton active />;
  if (!donnees || donnees.length === 0) {
    return <div style={{ padding: '32px 0', textAlign: 'center', color: '#9ca3af' }}>{t('noData')}</div>;
  }
  return (
    <ResponsiveContainer width="100%" height={hauteur}>
      <BarChart
        data={donnees}
        layout={vertical ? 'vertical' : 'horizontal'}
        margin={{ top: 0, right: 12, left: vertical ? 80 : -20, bottom: 0 }}
      >
        {vertical ? (
          <>
            <XAxis type="number" tick={{ fontSize: 11 }} />
            <YAxis type="category" dataKey={cleAxeX} tick={{ fontSize: 11 }} width={160} />
          </>
        ) : (
          <>
            <XAxis dataKey={cleAxeX} tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
          </>
        )}
        <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 12 }} />
        {barres.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
        {barres.map((b, i) => (
          <Bar key={b.dataKey} dataKey={b.dataKey} name={b.nom} radius={[4, 4, 0, 0]} fill={b.couleur ?? COULEURS[i]}>
            {barres.length === 1 && (donnees as Record<string, unknown>[]).map((_, idx) => (
              <Cell key={idx} fill={COULEURS[idx % COULEURS.length]} />
            ))}
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function AnalyticsPage() {
  const { t } = useTranslation('analytics');
  const { indicateurs, isLoading, fetchIndicateurs } = useAnalyticsStore();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const REGIONS = t('ascp:regions', { returnObjects: true }) as string[];

  const [niveauGeo, setNiveauGeo] = useState('region');
  const [region, setRegion] = useState<string | undefined>();
  const [periode, setPeriode] = useState('mois');
  const [typeContrat, setTypeContrat] = useState<string | undefined>();
  const [categorie, setCategorie] = useState<string | undefined>();

  const filtres = { niveauGeo, region, periode, typeContrat, categorie };

  useEffect(() => {
    fetchIndicateurs(filtres);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [niveauGeo, region, periode, typeContrat, categorie]);

  const libelleNiveau = t(`filters.niveauOptions.${niveauGeo}`);

  const reinitialiser = () => {
    setNiveauGeo('region');
    setRegion(undefined);
    setPeriode('mois');
    setTypeContrat(undefined);
    setCategorie(undefined);
  };

  return (
    <div style={{ paddingBottom: 40 }}>
      <Title level={isMobile ? 4 : 3} style={{ margin: '0 0 4px', color: '#111827' }}>
        {t('title')}
      </Title>
      <Text type="secondary" style={{ fontSize: 13 }}>{t('subtitle')}</Text>

      <Alert
        type="info"
        showIcon
        message={t('mapNotice')}
        style={{ borderRadius: 8, margin: '16px 0' }}
      />

      <Card style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginBottom: 16 }}>
        <Row gutter={[10, 10]} align="middle">
          <Col xs={12} sm={8} lg={4}>
            <Select
              value={niveauGeo}
              onChange={setNiveauGeo}
              style={{ width: '100%' }}
              options={NIVEAUX_GEO.map((n) => ({ value: n, label: t(`filters.niveauOptions.${n}`) }))}
            />
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <Select
              placeholder={t('filters.region')}
              allowClear
              value={region}
              onChange={setRegion}
              style={{ width: '100%' }}
              options={REGIONS.map((r) => ({ value: r, label: r }))}
            />
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <Select
              value={periode}
              onChange={setPeriode}
              style={{ width: '100%' }}
              options={PERIODES.map((p) => ({ value: p, label: t(`filters.periodeOptions.${p}`) }))}
            />
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <Select
              placeholder={t('filters.typeContrat')}
              allowClear
              value={typeContrat}
              onChange={setTypeContrat}
              style={{ width: '100%' }}
              options={TYPES_CONTRAT.map((v) => ({ value: v, label: t(`ascp:options.typeContrat.${v}`) }))}
            />
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <Select
              placeholder={t('filters.categorie')}
              allowClear
              value={categorie}
              onChange={setCategorie}
              style={{ width: '100%' }}
              options={CATEGORIES.map((v) => ({ value: v, label: t(`ascp:options.categoriesAsc.${v}`) }))}
            />
          </Col>
          <Col xs={24} sm={8} lg={4}>
            <Button icon={<ReloadOutlined />} onClick={reinitialiser} style={{ width: '100%' }}>
              {t('filters.reset')}
            </Button>
          </Col>
        </Row>
      </Card>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={12}>
          <BlocGeo
            titre={t('charts.nouveaux.title')}
            sousTitre={t('charts.nouveaux.subtitle', { niveau: libelleNiveau.toLowerCase() })}
            donnees={indicateurs?.nouveaux}
            niveauGeo={niveauGeo}
            isLoading={isLoading}
            onSelectionnerRegion={setRegion}
          />
        </Col>
        <Col xs={24} lg={12}>
          <BlocGeo
            titre={t('charts.total.title')}
            sousTitre={t('charts.total.subtitle', { niveau: libelleNiveau.toLowerCase() })}
            donnees={indicateurs?.totalParGeo}
            niveauGeo={niveauGeo}
            isLoading={isLoading}
            onSelectionnerRegion={setRegion}
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={12}>
          <BlocGraphique
            titre={t('charts.actifsParCategorie.title')}
            sousTitre={t('charts.actifsParCategorie.subtitle')}
            donnees={indicateurs?.actifsParCategorie}
            cleAxeX="categorie"
            barres={[
              { dataKey: 'actifs', nom: t('charts.tooltipActifs'), couleur: BRAND.vert },
              { dataKey: 'total', nom: t('charts.tooltipTotal'), couleur: '#d1d5db' },
            ]}
            isLoading={isLoading}
          />
        </Col>
        <Col xs={24} lg={12}>
          <BlocGraphique
            titre={t('charts.parCategorie.title')}
            sousTitre={t('charts.parCategorie.subtitle')}
            donnees={indicateurs?.parCategorie}
            cleAxeX="categorie"
            barres={[{ dataKey: 'count', nom: t('charts.tooltipCount') }]}
            isLoading={isLoading}
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <BlocGeo
            titre={t('charts.contractualises.title')}
            sousTitre={t('charts.contractualises.subtitle', { niveau: libelleNiveau.toLowerCase() })}
            donnees={indicateurs?.contractualisesParGeo}
            niveauGeo={niveauGeo}
            isLoading={isLoading}
            onSelectionnerRegion={setRegion}
          />
        </Col>
        <Col xs={24} lg={12}>
          <BlocGraphique
            titre={t('charts.besoinRenforcement.title')}
            sousTitre={t('charts.besoinRenforcement.subtitle')}
            donnees={indicateurs?.besoinRenforcementParModule}
            cleAxeX="module"
            barres={[{ dataKey: 'demandeurs', nom: t('charts.tooltipDemandeurs'), couleur: '#057ed3' }]}
            hauteur={320}
            vertical
            isLoading={isLoading}
          />
        </Col>
      </Row>

      <ChampsReporting region={region} />
    </div>
  );
}

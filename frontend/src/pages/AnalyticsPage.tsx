import { useEffect, useState } from 'react';
import { Row, Col, Card, Select, Typography, Grid, Button, Alert, Collapse } from 'antd';
import { FileExcelOutlined, ReloadOutlined } from '@ant-design/icons';
import { exporterIndicateurs } from '../utils/exportIndicateurs';
import { useTranslation } from 'react-i18next';
import { BRAND } from '../theme/brand';
import { useAnalyticsStore } from '../store/analytics.store';
import { useGeoStore, NIVEAUX_LOCALITE } from '../store/geo.store';
import { useFormulaire } from '../store/formulaire.store';
import { CLE_ORGANISATION, libelleOption } from '../utils/champsPersonnalises';
import { BlocGeo, BlocGraphique } from '../components/BlocsAnalytics';
import { LocalisationCascade, SELECTION_VIDE, type SelectionLocalisation } from '../components/LocalisationCascade';
import { IndicateursComplementaires, type ElementCarte } from '../components/IndicateursComplementaires';
import { ChampsReporting } from '../components/ChampsReporting';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const NIVEAUX_GEO = ['region', 'departement', 'district', 'arrondissement', 'commune', 'aireSante'] as const;

/** Libellé choisi à un niveau de la cascade, sous la forme attendue par le serveur (`undefined` si vide). */
const nomAu = (selection: SelectionLocalisation, type: (typeof NIVEAUX_LOCALITE)[number]) =>
  selection.noms[NIVEAUX_LOCALITE.indexOf(type)] ?? undefined;
const PERIODES = ['mois', 'trimestre', 'annee'] as const;
const TYPES_CONTRAT = ['PERMANENT', 'TEMPORAIRE'] as const;
const CATEGORIES = [
  'ASCP', 'ACCRA', 'APS', 'PERE_EDUCATEUR', 'MERE_NAVIGATEUR', 'RELAIS_COMMUNAUTAIRE',
  'DISTRIBUTEUR_COMMUNAUTAIRE', 'MENTOR_COMMUNAUTAIRE_TB', 'PAPA_CHAMPION', 'AUTRE',
] as const;

export function AnalyticsPage() {
  const { t } = useTranslation('analytics');
  const { indicateurs, isLoading, fetchIndicateurs } = useAnalyticsStore();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [niveauGeo, setNiveauGeo] = useState('region');
  const [localisation, setLocalisation] = useState<SelectionLocalisation>(SELECTION_VIDE);
  const [periode, setPeriode] = useState('mois');
  const [typeContrat, setTypeContrat] = useState<string | undefined>();
  const [categorie, setCategorie] = useState<string | undefined>();
  const [partenaire, setPartenaire] = useState<string | undefined>();
  // Élément cartographié de chaque indicateur par zone (module, équipement, maladie…) ; vide = choix du serveur.
  const [choix, setChoix] = useState<Partial<Record<ElementCarte, string>>>({});
  const { i18n } = useTranslation();
  const organisations = useFormulaire((e) => e.base.find((b) => b.cle === CLE_ORGANISATION)?.options);
  const optionsDe = useGeoStore((e) => e.optionsDe);

  const filtresGeo = {
    region: nomAu(localisation, 'REGION'),
    departement: nomAu(localisation, 'DEPARTEMENT'),
    district: nomAu(localisation, 'DISTRICT'),
    arrondissement: nomAu(localisation, 'ARRONDISSEMENT'),
    commune: nomAu(localisation, 'COMMUNE'),
    aireSante: nomAu(localisation, 'AIRE_DE_SANTE'),
  };
  const filtres = {
    niveauGeo, ...filtresGeo, periode, typeContrat, categorie, partenaire,
    variable: choix.variable,
    module: choix.module,
    equipement: choix.equipement,
    intrant: choix.intrant,
    maladieCurative: choix.maladieCurative,
    maladiePreventive: choix.maladiePreventive,
  };

  useEffect(() => {
    fetchIndicateurs(filtres);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [niveauGeo, JSON.stringify(filtresGeo), periode, typeContrat, categorie, partenaire, JSON.stringify(choix)]);

  const choisir = (element: ElementCarte, valeur: string | undefined) =>
    setChoix((c) => ({ ...c, [element]: valeur }));

  /** Clic sur une région de la carte : filtre sur cette région, comme dans la cascade. */
  const selectionnerRegion = (nom: string) => {
    const r = optionsDe('REGION', null).find((o) => o.nom === nom);
    if (!r) return;
    setLocalisation({
      ids: NIVEAUX_LOCALITE.map((_, i) => (i === 0 ? r.id : null)),
      noms: NIVEAUX_LOCALITE.map((_, i) => (i === 0 ? r.nom : null)),
    });
  };

  const libelleNiveau = t(`filters.niveauOptions.${niveauGeo}`);

  const reinitialiser = () => {
    setNiveauGeo('region');
    setLocalisation(SELECTION_VIDE);
    setPeriode('mois');
    setTypeContrat(undefined);
    setCategorie(undefined);
    setPartenaire(undefined);
    setChoix({});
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
          <Col xs={12} sm={8} lg={4}>
            <Select
              placeholder={t('filters.partenaire')}
              allowClear
              showSearch
              optionFilterProp="label"
              value={partenaire}
              onChange={setPartenaire}
              style={{ width: '100%' }}
              options={(organisations ?? []).map((o) => ({ value: o.valeur, label: libelleOption(o, i18n.language) }))}
            />
          </Col>
          <Col xs={24} sm={8} lg={4}>
            <Button icon={<ReloadOutlined />} onClick={reinitialiser} style={{ width: '100%' }}>
              {t('filters.reset')}
            </Button>
          </Col>
          <Col xs={24} sm={8} lg={4}>
            <Button
              icon={<FileExcelOutlined />}
              disabled={!indicateurs}
              style={{ width: '100%' }}
              onClick={() =>
                indicateurs &&
                exporterIndicateurs(
                  indicateurs,
                  Object.fromEntries(Object.entries(filtres).map(([k, v]) => [k, v === undefined ? undefined : String(v)])),
                  `indicateurs-${new Date().toISOString().slice(0, 10)}`,
                )
              }
            >
              {t('filters.export')}
            </Button>
          </Col>
        </Row>
        <Collapse
          ghost
          style={{ marginTop: 8 }}
          items={[{
            key: 'geo',
            label: <Text strong>{t('filters.geographie')}</Text>,
            children: <LocalisationCascade value={localisation} onChange={setLocalisation} />,
          }]}
        />
      </Card>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={12}>
          <BlocGeo
            titre={t('charts.nouveaux.title')}
            sousTitre={t('charts.nouveaux.subtitle', { niveau: libelleNiveau.toLowerCase() })}
            donnees={indicateurs?.nouveaux}
            niveauGeo={niveauGeo}
            isLoading={isLoading}
            onSelectionnerRegion={selectionnerRegion}
          />
        </Col>
        <Col xs={24} lg={12}>
          <BlocGeo
            titre={t('charts.total.title')}
            sousTitre={t('charts.total.subtitle', { niveau: libelleNiveau.toLowerCase() })}
            donnees={indicateurs?.totalParGeo}
            niveauGeo={niveauGeo}
            isLoading={isLoading}
            onSelectionnerRegion={selectionnerRegion}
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
            onSelectionnerRegion={selectionnerRegion}
          />
        </Col>
        <Col xs={24} lg={12}>
          <BlocGraphique
            titre={t('charts.besoinRenforcement.title')}
            sousTitre={t('charts.besoinRenforcement.subtitle')}
            donnees={indicateurs?.besoinRenforcementParModule}
            cleAxeX="module"
            barres={[{ dataKey: 'demandeurs', nom: t('charts.tooltipDemandeurs'), couleur: '#057ed3' }]}
            hauteur={Math.max(320, 40 * (indicateurs?.besoinRenforcementParModule?.length ?? 0) + 50)}
            largeurAxe={290}
            vertical
            isLoading={isLoading}
          />
        </Col>
      </Row>

      <IndicateursComplementaires
        indicateurs={indicateurs}
        isLoading={isLoading}
        niveauGeo={niveauGeo}
        onSelectionnerRegion={selectionnerRegion}
        choix={choix}
        onChoisir={choisir}
      />

      <ChampsReporting filtres={filtresGeo} />
    </div>
  );
}

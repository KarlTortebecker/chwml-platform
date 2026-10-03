import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Input, Button, Tag, Space, Typography, Card, Row, Col, Tooltip, Grid, Badge, Divider, Alert, Drawer, message,
} from 'antd';
import {
  SearchOutlined, PlusOutlined, EyeOutlined, EditOutlined, FilterOutlined, ClearOutlined,
} from '@ant-design/icons';
import type { ColumnsType, TableProps } from 'antd/es/table';
import { useTranslation } from 'react-i18next';
import { useAgentsStore, type Ascp } from '../store/agents.store';
import { useAuthStore } from '../store/auth.store';
import { useSynchro } from '../offline/sync';
import { useConnectivite } from '../offline/connectivity';
import { ListeCartesAscp } from '../components/ListeCartesAscp';
import { DataTable } from '../components/DataTable';
import { ExportModal, type ExportColumnChoix } from '../components/ExportModal';
import {
  ChampFiltreAscp, PanneauFiltresAvances, PanneauFiltresAutonome, useDescriptionFiltres,
  useFacettesGeo, CHAMPS_PRINCIPAUX,
} from '../components/FiltresAscp';
import { BoutonTri, EditeurTri } from '../components/TriAvance';
import { BRAND } from '../theme/brand';
import { COULEUR_STATUT, statutDe } from '../utils/validationAscp';
import {
  etatVersParams, filtresDepuisParams, nombreFiltresAvances, triDepuisParams,
  type EtatListe, type FiltresAscp, type NiveauTri,
} from '../utils/filtresAscp';

const { useBreakpoint } = Grid;
const { Title, Text } = Typography;

type Adresse = { region?: string; departement?: string; district?: string; arrondissement?: string; aireSante?: string };

/** Âge en années révolues ; `null` si la date est absente ou masquée (rôles à champs sensibles masqués). */
function ageDepuis(dateNaissance: unknown): number | null {
  if (typeof dateNaissance !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(dateNaissance)) return null;
  const n = new Date(dateNaissance);
  if (Number.isNaN(n.getTime())) return null;
  const auj = new Date();
  let age = auj.getFullYear() - n.getFullYear();
  if (auj.getMonth() < n.getMonth() || (auj.getMonth() === n.getMonth() && auj.getDate() < n.getDate())) age -= 1;
  return age >= 0 ? age : null;
}

const vide = <span style={{ color: '#d1d5db' }}>—</span>;

export function AgentsListPage() {
  const navigate  = useNavigate();
  const { t }     = useTranslation('ascp');
  const { page, pageSource, isLoading, fetchAgents } = useAgentsStore();
  const revision = useSynchro((s) => s.revision);
  const enLigne = useConnectivite((s) => s.enLigne);
  const { hasRole } = useAuthStore();
  const canEdit = hasRole('ADMIN_NATIONAL') || hasRole('EQUIPE_CADRE_DISTRICT') || hasRole('ADMIN') || hasRole('AGENT_SAISIE');
  const screens   = useBreakpoint();
  const isMobile  = !screens.md;
  const { puces, resume } = useDescriptionFiltres();

  // L'URL fait foi : filtres et tri survivent à un rechargement, se partagent
  // par lien, et le tableau de bord y renvoie (ex. /agents?sexe=FEMININ).
  const [sp, setSp] = useSearchParams();
  const filtres = useMemo(() => filtresDepuisParams(sp), [sp]);
  const tri = useMemo(() => triDepuisParams(sp), [sp]);
  const etatRef = useRef<EtatListe>({ filtres, tri });
  etatRef.current = { filtres, tri };

  const [pagination, setPagination] = useState({ page: 1, limit: 20 });
  const [recherche, setRecherche]   = useState(filtres.search ?? '');
  const [panneauOuvert, setPanneauOuvert] = useState(() => nombreFiltresAvances(filtres) > 0);
  const [exportOpen, setExportOpen] = useState(false);
  const [tiroirOuvert, setTiroirOuvert] = useState(false);

  const ecrire = useCallback((etat: EtatListe) => {
    etatRef.current = etat;
    setSp(new URLSearchParams(etatVersParams(etat)), { replace: true });
    setPagination((p) => ({ ...p, page: 1 }));
  }, [setSp]);
  const majFiltres = useCallback(
    (patch: Partial<FiltresAscp>) =>
      ecrire({ filtres: { ...etatRef.current.filtres, ...patch }, tri: etatRef.current.tri }),
    [ecrire],
  );
  const majTri = useCallback(
    (nouveau: NiveauTri[]) => ecrire({ filtres: etatRef.current.filtres, tri: nouveau }),
    [ecrire],
  );

  /* Recherche libre : appliquée après une courte pause de frappe. */
  useEffect(() => {
    if (recherche.trim() === (etatRef.current.filtres.search ?? '')) return;
    const minuteur = setTimeout(() => majFiltres({ search: recherche.trim() || undefined }), 350);
    return () => clearTimeout(minuteur);
  }, [recherche, majFiltres]);
  /* Filtre modifié ailleurs (puce, réinitialisation, lien) : le champ suit, sans manger les espaces en cours de frappe. */
  useEffect(() => {
    setRecherche((actuelle) => (actuelle.trim() === (filtres.search ?? '') ? actuelle : (filtres.search ?? '')));
  }, [filtres.search]);

  // `revision` : la copie locale a changé (synchronisation) ; `enLigne` : la source des données bascule.
  const cleRequete = JSON.stringify({ ...etatVersParams({ filtres, tri }), ...pagination, revision, enLigne });
  useEffect(() => {
    fetchAgents({ ...etatVersParams({ filtres, tri }), page: pagination.page, limit: pagination.limit });
  }, [cleRequete]); // eslint-disable-line react-hooks/exhaustive-deps

  const { facettes, chargement: chargementGeo } = useFacettesGeo(filtres, majFiltres);

  const listePuces = puces(filtres);
  const nbAvances  = nombreFiltresAvances(filtres);
  const filtresActifs = listePuces.length > 0 || !!filtres.search || tri.length > 0;

  const reinitialiser = () => {
    setRecherche('');
    ecrire({ filtres: {}, tri: [] });
  };

  const decrireTri = (niveaux: NiveauTri[]) =>
    niveaux
      .map((n) => `${t(`list.sort.criteria.${n.cle}`)} ${n.ordre === 'ASC' ? '↑' : '↓'}`)
      .join(' › ');

  /** Tri d'un clic sur un en-tête de colonne, pagination via le pied de tableau. */
  const handleTableChange: NonNullable<TableProps<Ascp>['onChange']> = (pag, _f, sorter, extra) => {
    if (extra.action === 'sort') {
      const s = Array.isArray(sorter) ? sorter[0] : sorter;
      majTri(s?.order
        ? [{ cle: String(s.columnKey ?? s.field), ordre: s.order === 'ascend' ? 'ASC' : 'DESC' }]
        : []);
    } else {
      setPagination({ page: pag.current ?? 1, limit: pag.pageSize ?? 20 });
    }
  };

  const ordreColonne = (cle: string) =>
    tri[0]?.cle === cle ? (tri[0].ordre === 'ASC' ? ('ascend' as const) : ('descend' as const)) : null;

  const columns: ColumnsType<Ascp> = [
    {
      title: t('list.columns.code'),
      key: 'codeAscp',
      dataIndex: 'codeAscp',
      width: 150,
      sorter: true,
      sortOrder: ordreColonne('codeAscp'),
      render: (v) => v
        ? <span style={{ fontFamily: 'monospace', color: BRAND.primaireTexte, fontWeight: 600 }}>{v}</span>
        : vide,
    },
    {
      title: t('list.columns.fullName'),
      key: 'nomComplet',
      sorter: true,
      sortOrder: ordreColonne('nomComplet'),
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600, color: '#111827' }}>
            {r.nomComplet ?? r.prenom}
            {(r as { _pending?: number })._pending === 1 && (
              <Tag color="gold" style={{ marginLeft: 8, fontWeight: 400 }}>{t('list.offline.pendingTag')}</Tag>
            )}
          </div>
          {r.telephone && (
            <div style={{ fontSize: 12, color: '#6b7280' }}>{r.telephone as string}</div>
          )}
        </div>
      ),
    },
    {
      title: t('list.columns.region'),
      key: 'region',
      width: 130,
      sorter: true,
      sortOrder: ordreColonne('region'),
      render: (_, r) => {
        const region = (r.adresse as Adresse | undefined)?.region;
        return region ? <Tag style={{ fontSize: 12 }}>{region}</Tag> : vide;
      },
    },
    {
      title: t('list.columns.departement'),
      key: 'departement',
      width: 150,
      sorter: true,
      sortOrder: ordreColonne('departement'),
      render: (_, r) => (r.adresse as Adresse | undefined)?.departement ?? vide,
    },
    {
      title: t('list.columns.age'),
      key: 'age',
      width: 80,
      sorter: true,
      sortOrder: ordreColonne('age'),
      render: (_, r) => {
        const age = ageDepuis(r.dateNaissance);
        return age != null ? age : vide;
      },
    },
    {
      title: t('list.columns.sexe'),
      key: 'sexe',
      dataIndex: 'sexe',
      width: 90,
      sorter: true,
      sortOrder: ordreColonne('sexe'),
      render: (v) => v
        ? <span style={{ fontSize: 13 }}>{v === 'MASCULIN' ? '♂ M' : '♀ F'}</span>
        : vide,
    },
    {
      title: t('list.columns.statut'),
      key: 'statut',
      dataIndex: 'statutFonctionnel',
      width: 100,
      sorter: true,
      sortOrder: ordreColonne('statut'),
      render: (v) => (
        <Tag
          color={v === 'ACTIF' ? 'green' : v === 'DECEDE' ? 'red' : 'gold'}
          style={{ borderRadius: 20, fontWeight: 500 }}
        >
          {v}
        </Tag>
      ),
    },
    {
      title: t('list.columns.fiche'),
      dataIndex: 'statutValidation',
      width: 130,
      render: (_, r) => (
        <Tag color={COULEUR_STATUT[statutDe(r)]} style={{ borderRadius: 20 }}>
          {t(`options.statutValidation.${statutDe(r)}`)}
        </Tag>
      ),
    },
    {
      title: t('list.columns.actions'),
      width: 80,
      render: (_, r) => (
        <Space size={4}>
          <Tooltip title={t('list.actionsTooltip.view')}>
            <Button
              size="small" type="text" icon={<EyeOutlined />}
              onClick={(e) => { e.stopPropagation(); navigate(`/agents/${r.id}`); }}
            />
          </Tooltip>
          {canEdit && (
            <Tooltip title={t('list.actionsTooltip.edit')}>
              <Button
                size="small" type="text" icon={<EditOutlined />}
                onClick={(e) => { e.stopPropagation(); navigate(`/agents/${r.id}/edit`); }}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  const col = (k: string) => `list.export.columns.${k}`;
  const adresse = (r: Ascp) => (r.adresse as Adresse | undefined) ?? {};
  const EXPORT_COLUMNS: ExportColumnChoix<Ascp>[] = [
    { key: 'code',        label: t(col('code')),        value: (r) => r.codeAscp ?? '' },
    { key: 'fullName',    label: t(col('fullName')),    value: (r) => r.nomComplet },
    { key: 'telephone',   label: t(col('telephone')),   value: (r) => (r.telephone as string) ?? '' },
    { key: 'region',      label: t(col('region')),      value: (r) => adresse(r).region ?? '' },
    { key: 'sexe',        label: t(col('sexe')),        value: (r) => (r.sexe as string) ?? '' },
    { key: 'statut',      label: t(col('statut')),      value: (r) => r.statutFonctionnel },
    { key: 'ficheValidee', label: t(col('ficheValidee')), value: (r) => (r.valide ? t(col('oui')) : t(col('non'))) },
    // Colonnes secondaires : à cocher dans la fenêtre d'export.
    { key: 'departement',    defaultSelected: false, label: t(col('departement')),    value: (r) => adresse(r).departement ?? '' },
    { key: 'district',       defaultSelected: false, label: t(col('district')),       value: (r) => adresse(r).district ?? '' },
    { key: 'arrondissement', defaultSelected: false, label: t(col('arrondissement')), value: (r) => adresse(r).arrondissement ?? '' },
    { key: 'aireSante',      defaultSelected: false, label: t(col('aireSante')),      value: (r) => adresse(r).aireSante ?? '' },
    { key: 'age',            defaultSelected: false, label: t(col('age')),            value: (r) => ageDepuis(r.dateNaissance) ?? '' },
    {
      key: 'niveauScolaire', defaultSelected: false, label: t(col('niveauScolaire')),
      value: (r) => {
        const n = (r.backgroundProfessionnel as { niveauScolaire?: string } | undefined)?.niveauScolaire;
        return n ? t(`options.niveauScolaire.${n}`, { defaultValue: n }) : '';
      },
    },
    {
      key: 'statutMatrimonial', defaultSelected: false, label: t(col('statutMatrimonial')),
      value: (r) => {
        const s = r.statutMatrimonial as string | undefined;
        return s ? t(`options.statutMatrimonial.${s}`, { defaultValue: s }) : '';
      },
    },
    {
      key: 'createdAt', defaultSelected: false, label: t(col('createdAt')),
      value: (r) => (r.createdAt ? new Date(r.createdAt).toLocaleDateString('fr-FR') : ''),
    },
  ];

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        alignItems: 'flex-start', marginBottom: isMobile ? 12 : 24, gap: 8,
      }}>
        <div>
          <Title level={isMobile ? 4 : 3} style={{ margin: 0, color: '#111827' }}>
            {t('list.title')}
          </Title>
          <span style={{ color: '#6b7280', fontSize: 13 }}>
            {t('list.subtitle', { count: page?.total?.toLocaleString('fr-FR') ?? '—' })}
          </span>
        </div>
        {canEdit && (
          <Button
            type="primary" icon={<PlusOutlined />}
            onClick={() => navigate('/agents/new')}
            style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre, borderRadius: 8, flexShrink: 0 }}
          >
            {isMobile ? null : t('list.newButton')}
          </Button>
        )}
      </div>

      {pageSource === 'local' && (
        <Alert type="info" showIcon message={t('list.offline.copy')} style={{ marginBottom: 12, borderRadius: 8 }} />
      )}

      <Card style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginBottom: 16 }}>
        {isMobile ? (
          <div style={{ display: 'flex', gap: 8 }}>
            <Input
              placeholder={t('list.search.placeholder')}
              prefix={<SearchOutlined style={{ color: '#9ca3af' }} />}
              allowClear
              size="large"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
            />
            <Badge count={listePuces.length + tri.length} size="small" color={BRAND.primaire} offset={[-4, 4]}>
              <Button size="large" icon={<FilterOutlined />} onClick={() => setTiroirOuvert(true)} aria-label={t('list.filters.more')} />
            </Badge>
          </div>
        ) : (
        <>
        <Row gutter={[10, 10]}>
          <Col xs={24} sm={12} lg={6}>
            <Input
              placeholder={t('list.search.placeholder')}
              prefix={<SearchOutlined style={{ color: '#9ca3af' }} />}
              allowClear
              style={{ borderRadius: 8 }}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
            />
          </Col>
          {CHAMPS_PRINCIPAUX.map((champ) => (
            <Col key={champ} xs={12} sm={champ === 'tranche' ? 12 : 6} lg={champ === 'sexe' ? 3 : 4}>
              <ChampFiltreAscp
                champ={champ}
                filtres={filtres}
                onChange={majFiltres}
                facettes={facettes}
                chargementGeo={chargementGeo}
              />
            </Col>
          ))}
          <Col xs={24} lg={24}>
            <Space wrap size={8}>
              <Badge count={nbAvances} size="small" color={BRAND.primaire} offset={[-4, 4]}>
                <Button
                  icon={<FilterOutlined />}
                  type={panneauOuvert ? 'primary' : 'default'}
                  ghost={panneauOuvert}
                  onClick={() => setPanneauOuvert((o) => !o)}
                >
                  {t('list.filters.more')}
                </Button>
              </Badge>
              <BoutonTri tri={tri} onChange={majTri} />
              {filtresActifs && (
                <Button type="link" icon={<ClearOutlined />} onClick={reinitialiser}>
                  {t('list.filters.reset')}
                </Button>
              )}
            </Space>
          </Col>
        </Row>

        {panneauOuvert && (
          <div style={{
            marginTop: 14, padding: 14, background: '#fafafa',
            border: '1px solid #f0f0f0', borderRadius: 8,
          }}>
            <PanneauFiltresAvances
              filtres={filtres} onChange={majFiltres}
              facettes={facettes} chargementGeo={chargementGeo}
            />
          </div>
        )}

        </>
        )}

        {(listePuces.length > 0 || tri.length > 0) && (
          <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {listePuces.map((p) => (
              <Tag key={p.id} closable color="green" onClose={(e) => { e.preventDefault(); majFiltres(p.efface); }}>
                {p.libelle}
              </Tag>
            ))}
            {tri.length > 0 && (
              <>
                {listePuces.length > 0 && <Divider type="vertical" />}
                <Tag closable color="blue" onClose={(e) => { e.preventDefault(); majTri([]); }}>
                  {t('list.sort.summary')} {decrireTri(tri)}
                </Tag>
              </>
            )}
          </div>
        )}
      </Card>

      <Card style={{ borderRadius: 12, border: '1px solid #f3f4f6' }} styles={{ body: { padding: isMobile ? 10 : undefined } }}>
        {isMobile ? (
          <ListeCartesAscp
            data={page?.data ?? []}
            loading={isLoading}
            total={page?.total ?? 0}
            page={pagination.page}
            limit={pagination.limit}
            onPage={(p, l) => setPagination({ page: p, limit: l })}
            onOpen={(id) => navigate(`/agents/${id}`)}
            onEdit={canEdit ? (id) => navigate(`/agents/${id}/edit`) : undefined}
          />
        ) : (
        <DataTable<Ascp>
          columns={columns}
          dataSource={page?.data ?? []}
          rowKey="id"
          loading={isLoading}
          onRow={(r) => ({ onClick: () => navigate(`/agents/${r.id}`), style: { cursor: 'pointer' } })}
          onExportClick={() => (enLigne ? setExportOpen(true) : message.warning(t('list.offline.exportUnavailable')))}
          onChange={handleTableChange}
          pagination={{
            total: page?.total,
            pageSize: pagination.limit,
            current: pagination.page,
          }}
        />
        )}
      </Card>

      <Drawer
        open={tiroirOuvert}
        className="drawer-avec-marge"
        onClose={() => setTiroirOuvert(false)}
        placement="bottom"
        height="88%"
        title={t('list.filters.more')}
        extra={<Button type="link" onClick={reinitialiser}>{t('list.filters.reset')}</Button>}
        footer={
          <Button type="primary" block size="large" onClick={() => setTiroirOuvert(false)}
            style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }}>
            {t('list.filters.showResults', { count: page?.total ?? 0 })}
          </Button>
        }
      >
        <PanneauFiltresAvances
          filtres={filtres} onChange={majFiltres} avecPrincipaux
          facettes={facettes} chargementGeo={chargementGeo}
        />
        <Divider style={{ margin: '14px 0 10px' }} />
        <Text strong style={{ fontSize: 12, color: BRAND.primaireTexte, textTransform: 'uppercase', letterSpacing: 0.4 }}>
          {t('list.sort.title')}
        </Text>
        <div style={{ marginTop: 8 }}>
          <EditeurTri tri={tri} onChange={majTri} />
        </div>
      </Drawer>

      <ExportModal<Ascp, EtatListe>
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title={t('list.export.title')}
        filename="registre-ascp"
        endpoint="/ascp"
        exportColumns={EXPORT_COLUMNS}
        initialFilters={{ filtres, tri }}
        toParams={etatVersParams}
        describe={(v) => {
          const parties = [
            v.filtres.search ? `${t('list.export.filters.search.label')} : "${v.filtres.search}"` : '',
            resume(v.filtres),
            v.tri.length ? `${t('list.sort.summary')} ${decrireTri(v.tri)}` : '',
          ].filter(Boolean);
          return parties.length ? parties.join(' | ') : undefined;
        }}
        renderFilters={({ value, setValue }) => {
          const majFiltresExport = (patch: Partial<FiltresAscp>) =>
            setValue((prev) => ({ ...prev, filtres: { ...prev.filtres, ...patch } }));
          return (
            <>
              <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                {t('list.export.filters.search.label')}
              </Text>
              <Input
                allowClear
                prefix={<SearchOutlined style={{ color: '#9ca3af' }} />}
                placeholder={t('list.export.filters.search.placeholder')}
                value={value.filtres.search ?? ''}
                onChange={(e) => majFiltresExport({ search: e.target.value || undefined })}
                style={{ marginBottom: 14 }}
              />
              <PanneauFiltresAutonome filtres={value.filtres} onChange={majFiltresExport} avecPrincipaux />
              <Divider style={{ margin: '14px 0 10px' }} />
              <Text strong style={{ fontSize: 12, color: BRAND.primaireTexte, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                {t('list.sort.title')}
              </Text>
              <div style={{ marginTop: 8 }}>
                <EditeurTri tri={value.tri} onChange={(nouveau) => setValue((prev) => ({ ...prev, tri: nouveau }))} />
              </div>
            </>
          );
        }}
      />
    </div>
  );
}

import { useEffect, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Row, Col, Card, Statistic, Table, Tag, Typography, Skeleton, Button, Alert, Grid } from 'antd';
import {
  TeamOutlined, CheckCircleOutlined, GlobalOutlined, UserAddOutlined, SafetyCertificateOutlined,
  EditOutlined, FileDoneOutlined, ReadOutlined, ArrowUpOutlined, ArrowDownOutlined,
} from '@ant-design/icons';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, Legend, PieChart, Pie,
  AreaChart, Area, CartesianGrid, LabelList,
} from 'recharts';
import { useTranslation } from 'react-i18next';
import { useAgentsStore } from '../store/agents.store';
import { useAuthStore } from '../store/auth.store';
import { useSynchro } from '../offline/sync';
import { useConnectivite } from '../offline/connectivity';
import { bornesTranche } from '../utils/filtresAscp';

import { BRAND, SERIE_CATEGORIELLE } from '../theme/brand';
import { COULEUR_STATUT, statutDe } from '../utils/validationAscp';
const { Title, Text } = Typography;

const REGION_COLORS = SERIE_CATEGORIELLE;
const COULEUR_HOMMES = BRAND.vert;
const COULEUR_FEMMES = '#057ed3';
const COULEUR_NEUTRE = '#d1d5db';

const CARTE = { borderRadius: 12, border: '1px solid #f3f4f6' } as const;
/** Valeur écrite au bout d'une barre : une capture reprise dans un rapport n'a pas d'infobulle. */
const valeurBarre = (cle: string, position: 'right' | 'top') => (
  <LabelList
    dataKey={cle} position={position} style={{ fontSize: 10, fill: '#374151' }}
    formatter={(v: unknown) => (typeof v === 'number' ? v.toLocaleString('fr-FR') : String(v ?? ''))}
  />
);

const TOOLTIP = { borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 12 } as const;
const CLIQUABLE = { cursor: 'pointer' } as const;

/** Recharts renvoie la ligne d'origine dans `payload` (ou à plat selon le type de graphe). */
function ligne<T>(d: unknown): T {
  return ((d as { payload?: T }).payload ?? d) as T;
}

/** Premier et dernier jour d'un mois `AAAA-MM`, pour ouvrir la liste sur ce mois. */
function bornesMois(mois: string): { createdFrom: string; createdTo: string } {
  const [annee, m] = mois.split('-').map(Number);
  const dernier = new Date(annee, m, 0).getDate();
  return { createdFrom: `${mois}-01`, createdTo: `${mois}-${String(dernier).padStart(2, '0')}` };
}

function debutMoisCourant(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
}

function Bloc({
  titre, extra, children, hauteur100,
}: { titre: string; extra?: ReactNode; children: ReactNode; hauteur100?: boolean }) {
  return (
    <Card
      title={<span style={{ fontWeight: 600 }}>{titre}</span>}
      extra={extra}
      style={{ ...CARTE, ...(hauteur100 ? { height: '100%' } : {}) }}
    >
      {children}
    </Card>
  );
}

export function DashboardPage() {
  const mobile = !Grid.useBreakpoint().md;
  const { t } = useTranslation('dashboard');
  const { t: tAscp } = useTranslation('ascp');
  const navigate = useNavigate();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const { stats, statsCopieDu, page, fetchStats, fetchAgents, isLoading } = useAgentsStore();
  const revision = useSynchro((s) => s.revision);
  const enLigne = useConnectivite((s) => s.enLigne);

  useEffect(() => {
    fetchStats();
    fetchAgents({ limit: 10 });
  }, [revision, enLigne]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Ouvre la liste des ASCp déjà filtrée : chaque indicateur du tableau de bord est un lien vers sa population. */
  const versListe = (params: Record<string, string | undefined>) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v != null) as [string, string][],
    ).toString();
    navigate(qs ? `/agents?${qs}` : '/agents');
  };

  const vide = <div style={{ padding: '32px 0', textAlign: 'center', color: '#9ca3af' }}>{t('charts.noData')}</div>;

  const columns = [
    {
      title: t('table.code'),
      dataIndex: 'codeAscp',
      render: (v: string) => v ?? <span style={{ color: '#9ca3af' }}>—</span>,
    },
    {
      title: t('table.fullName'),
      render: (_: unknown, r: { prenom: string; nomComplet: string }) =>
        r.nomComplet ?? r.prenom ?? '—',
    },
    {
      title: t('table.status'),
      dataIndex: 'statutFonctionnel',
      render: (v: string) => (
        <Tag color={v === 'ACTIF' ? 'green' : v === 'DECEDE' ? 'red' : 'gold'}>
          {v}
        </Tag>
      ),
    },
    {
      title: t('table.record'),
      dataIndex: 'statutValidation',
      render: (_: unknown, r: { statutValidation?: string; valide?: boolean }) => (
        <Tag color={COULEUR_STATUT[statutDe(r)]}>{tAscp(`options.statutValidation.${statutDe(r)}`)}</Tag>
      ),
    },
  ];

  const pct = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

  const kpis = stats ? [
    {
      title: t('kpi.total'), value: stats.total, icon: <TeamOutlined />,
      color: BRAND.vert, bg: '#e8f5ee', onClick: () => versListe({}),
    },
    {
      title: t('kpi.active'), value: stats.actifs, icon: <CheckCircleOutlined />,
      color: BRAND.vert, bg: '#e8f5ee', onClick: () => versListe({ statut: 'ACTIF' }),
    },
    {
      title: t('kpi.newThisMonth'), value: stats.nouveauxMois, icon: <UserAddOutlined />,
      color: '#2563eb', bg: '#eff6ff',
      onClick: () => versListe({ createdFrom: debutMoisCourant() }),
      note: (
        <span style={{ fontSize: 12, color: '#6b7280' }}>
          {stats.nouveauxMois >= stats.nouveauxMoisPrecedent
            ? <ArrowUpOutlined style={{ color: BRAND.vert }} />
            : <ArrowDownOutlined style={{ color: '#c22127' }} />}
          {' '}{t('kpi.vsLastMonth', { count: stats.nouveauxMoisPrecedent })}
        </span>
      ),
    },
    {
      title: t('kpi.regions'), value: stats.parRegion.length, icon: <GlobalOutlined />,
      color: '#057ed3', bg: '#e5f2fc',
    },
    {
      title: t('kpi.validated'), value: stats.valides, icon: <SafetyCertificateOutlined />,
      color: BRAND.vert, bg: '#e8f5ee', onClick: () => versListe({ valide: 'true' }),
      note: <span style={{ fontSize: 12, color: '#6b7280' }}>{t('kpi.validatedRate', { pct: pct(stats.valides, stats.total) })}</span>,
    },
    {
      title: t('kpi.drafts'), value: stats.brouillons, icon: <EditOutlined />,
      color: '#d97706', bg: '#fffce6', onClick: () => versListe({ valide: 'false' }),
    },
    {
      title: t('kpi.contracted'), value: stats.contractualises, icon: <FileDoneOutlined />,
      color: BRAND.vert, bg: '#e8f5ee', onClick: () => versListe({ contractualise: 'true' }),
    },
    {
      title: t('kpi.needTraining'), value: stats.besoinRenforcement, icon: <ReadOutlined />,
      color: '#c22127', bg: '#fdeced', onClick: () => versListe({ besoinRenforcement: 'true' }),
    },
  ] : [];

  const sexeConnu = stats ? stats.femmes + stats.hommes : 0;
  const donneesSexe = stats ? [
    { cle: 'FEMININ', nom: t('charts.female'), valeur: stats.femmes, couleur: COULEUR_FEMMES },
    { cle: 'MASCULIN', nom: t('charts.male'), valeur: stats.hommes, couleur: COULEUR_HOMMES },
    { cle: '', nom: t('charts.unknownSex'), valeur: stats.total - sexeConnu, couleur: COULEUR_NEUTRE },
  ].filter((d) => d.valeur > 0) : [];

  const donneesAge = (stats?.parTrancheAge ?? [])
    .filter((x) => x.tranche !== 'inconnu')
    .map((x) => ({ ...x, libelle: t(`charts.ageGroups.${x.tranche}`) }));
  const ageInconnu = stats?.parTrancheAge.find((x) => x.tranche === 'inconnu')?.total ?? 0;

  const donneesMois = (stats?.evolutionMensuelle ?? []).map((x) => {
    const [annee, m] = x.mois.split('-').map(Number);
    return { ...x, libelle: new Date(annee, m - 1, 1).toLocaleDateString(undefined, { month: 'short' }) };
  });

  const statuts = stats ? [
    { cle: 'ACTIF', label: t('charts.active'), value: stats.actifs, color: BRAND.vert },
    { cle: 'INACTIF', label: t('charts.inactive'), value: stats.inactifs, color: '#d97706' },
    { cle: 'DECEDE', label: t('charts.deceased'), value: stats.decedes, color: '#c22127' },
  ] : [];

  const barresHorizontales = <T extends object>(
    donnees: T[], cleNom: keyof T, onClick: (l: T) => void, couleurs = REGION_COLORS,
  ) => (
    <ResponsiveContainer width="100%" height={Math.max(220, donnees.length * 32)}>
      <BarChart data={donnees} layout="vertical" margin={{ top: 0, right: 48, left: 8, bottom: 0 }}>
        <CartesianGrid horizontal={false} stroke="#f3f4f6" />
        <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
        <YAxis type="category" dataKey={cleNom as string} tick={{ fontSize: 11 }} width={130} />
        <Tooltip
          formatter={(v) => [`${v} ASCp`, t('charts.tooltipTotal')]}
          contentStyle={TOOLTIP}
        />
        <Bar dataKey="count" radius={[0, 4, 4, 0]} style={CLIQUABLE} isAnimationActive={false} onClick={(d) => onClick(ligne<T>(d))}>
          {donnees.map((_, i) => <Cell key={i} fill={couleurs[i % couleurs.length]} />)}
          {valeurBarre('count', 'right')}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );

  return (
    <div style={{ padding: '0 0 40px' }}>
      <Title level={3} style={{ color: '#111827', marginBottom: 4 }}>
        {t('title')}
      </Title>
      <Text type="secondary" style={{ fontSize: 13, display: 'block', marginBottom: 24 }}>
        {t('subtitle')}
      </Text>
      {statsCopieDu && (
        <Alert
          type="info" showIcon style={{ marginBottom: 16, borderRadius: 8 }}
          message={t('offlineCopy', { date: new Date(statsCopieDu).toLocaleString() })}
        />
      )}

      {stats && stats.enRetard > 0 && hasPermission('ASCP_READ') && (
        <div
          role="button" tabIndex={0} style={{ marginBottom: 16, cursor: 'pointer' }}
          onClick={() => versListe({ enRetard: 'true' })}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); versListe({ enRetard: 'true' }); } }}
        >
          <Alert
            type="warning" showIcon style={{ borderRadius: 8 }}
            message={t('lateAlert.title', { count: stats.enRetard })}
            description={t('lateAlert.description')}
          />
        </div>
      )}

      {/* KPI cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {(stats ? kpis : Array.from({ length: 8 }, () => null)).map((kpi, i) => (
          <Col xs={12} sm={12} lg={6} key={kpi?.title ?? i}>
            <Card
              hoverable={!!kpi?.onClick}
              onClick={kpi?.onClick}
              style={{ ...CARTE, ...(kpi?.onClick ? CLIQUABLE : {}) }}
              styles={{ body: { padding: mobile ? '14px 16px' : '20px 24px' } }}
            >
              {kpi ? (
                <div style={{ display: 'flex', flexDirection: mobile ? 'column' : 'row', alignItems: mobile ? 'flex-start' : 'center', gap: mobile ? 8 : 16 }}>
                  <div style={{
                    width: 48, height: 48, borderRadius: 12,
                    background: kpi.bg, color: kpi.color,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 22, flexShrink: 0,
                  }}>
                    {kpi.icon}
                  </div>
                  <div>
                    <Statistic
                      title={<span style={{ color: '#6b7280', fontSize: 13 }}>{kpi.title}</span>}
                      value={kpi.value}
                      styles={{ content: { color: '#111827', fontSize: 28, fontWeight: 700 } }}
                    />
                    {'note' in kpi && kpi.note}
                  </div>
                </div>
              ) : (
                <Skeleton active paragraph={false} />
              )}
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        {/* Par région */}
        <Col xs={24} lg={14}>
          <Bloc titre={t('charts.byRegion')} hauteur100>
            {stats ? (
              stats.parRegion.length > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={stats.parRegion} margin={{ top: 16, right: 0, left: -20, bottom: 0 }}>
                    <XAxis dataKey="region" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip
                      formatter={(v) => [`${v} ASCp`, t('charts.tooltipTotal')]}
                      contentStyle={TOOLTIP}
                    />
                    <Bar
                      dataKey="count" radius={[4, 4, 0, 0]} style={CLIQUABLE} isAnimationActive={false}
                      onClick={(d) => versListe({ region: ligne<{ region: string }>(d).region })}
                    >
                      {stats.parRegion.map((_, i) => (
                        <Cell key={i} fill={REGION_COLORS[i % REGION_COLORS.length]} />
                      ))}
                      {valeurBarre('count', 'top')}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : vide
            ) : <Skeleton active />}
          </Bloc>
        </Col>

        {/* Statut */}
        <Col xs={24} lg={10}>
          <Bloc titre={t('charts.activationRate')} hauteur100>
            {stats ? (
              <div style={{ padding: '8px 0' }}>
                {statuts.map((item) => {
                  const p = pct(item.value, stats.total);
                  return (
                    <div
                      key={item.cle}
                      role="button"
                      tabIndex={0}
                      onClick={() => versListe({ statut: item.cle })}
                      onKeyDown={(e) => { if (e.key === 'Enter') versListe({ statut: item.cle }); }}
                      style={{ marginBottom: 20, ...CLIQUABLE }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontWeight: 500 }}>{item.label}</span>
                        <span style={{ color: item.color, fontWeight: 700 }}>
                          {item.value.toLocaleString()} ({p}%)
                        </span>
                      </div>
                      <div style={{ background: '#f3f4f6', borderRadius: 8, height: 10, overflow: 'hidden' }}>
                        <div style={{
                          width: `${p}%`, height: '100%',
                          background: item.color, borderRadius: 8,
                          transition: 'width 0.8s ease',
                        }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : <Skeleton active />}
          </Bloc>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        {/* Évolution des enregistrements */}
        <Col xs={24} lg={14}>
          <Bloc titre={t('charts.evolution')} hauteur100>
            {stats ? (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={donneesMois} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="degradeEvolution" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={BRAND.primaire} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={BRAND.primaire} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#f3f4f6" />
                  <XAxis dataKey="libelle" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip
                    formatter={(v) => [`${v}`, t('charts.tooltipNew')]}
                    contentStyle={TOOLTIP}
                  />
                  <Area
                    type="monotone" dataKey="count" stroke={BRAND.primaire} strokeWidth={2}
                    fill="url(#degradeEvolution)" style={CLIQUABLE}
                    activeDot={{
                      r: 5,
                      onClick: (_e: unknown, d: unknown) => {
                        const mois = ligne<{ mois?: string }>(d).mois;
                        if (mois) versListe(bornesMois(mois));
                      },
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : <Skeleton active />}
          </Bloc>
        </Col>

        {/* Sexe */}
        <Col xs={24} lg={10}>
          <Bloc titre={t('charts.bySex')} hauteur100>
            {stats ? (
              donneesSexe.length > 0 ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <ResponsiveContainer width={200} height={200}>
                    <PieChart>
                      <Pie
                        data={donneesSexe} dataKey="valeur" nameKey="nom"
                        innerRadius={55} outerRadius={85} paddingAngle={2} style={CLIQUABLE}
                        onClick={(d) => {
                          const cle = ligne<{ cle: string }>(d).cle;
                          if (cle) versListe({ sexe: cle });
                        }}
                      >
                        {donneesSexe.map((d) => <Cell key={d.cle} fill={d.couleur} />)}
                      </Pie>
                      <Tooltip contentStyle={TOOLTIP} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div>
                    {donneesSexe.map((d) => (
                      <div key={d.cle} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                        <span style={{ width: 10, height: 10, borderRadius: 3, background: d.couleur }} />
                        <span style={{ minWidth: 90 }}>{d.nom}</span>
                        <strong>{d.valeur.toLocaleString()}</strong>
                        <Text type="secondary">({pct(d.valeur, stats.total)}%)</Text>
                      </div>
                    ))}
                    {stats.ageMoyen != null && (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {t('kpi.averageAge')} : {t('kpi.years', { value: stats.ageMoyen })}
                      </Text>
                    )}
                  </div>
                </div>
              ) : vide
            ) : <Skeleton active />}
          </Bloc>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        {/* Pyramide des âges */}
        <Col xs={24} lg={12}>
          <Bloc
            titre={t('charts.byAge')}
            hauteur100
            extra={ageInconnu > 0
              ? <Text type="secondary" style={{ fontSize: 12 }}>{t('charts.ageGroups.inconnu')} : {ageInconnu}</Text>
              : undefined}
          >
            {stats ? (
              donneesAge.some((x) => x.total > 0) ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={donneesAge} margin={{ top: 16, right: 0, left: -20, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#f3f4f6" />
                    <XAxis dataKey="libelle" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip contentStyle={TOOLTIP} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="masculin" name={t('charts.male')} fill={COULEUR_HOMMES}
                      radius={[4, 4, 0, 0]} style={CLIQUABLE} isAnimationActive={false}
                      onClick={(d) => versListe({
                        ...bornesEnParams(ligne<{ tranche: string }>(d).tranche), sexe: 'MASCULIN',
                      })}
                    >
                      {valeurBarre('masculin', 'top')}
                    </Bar>
                    <Bar
                      dataKey="feminin" name={t('charts.female')} fill={COULEUR_FEMMES}
                      radius={[4, 4, 0, 0]} style={CLIQUABLE} isAnimationActive={false}
                      onClick={(d) => versListe({
                        ...bornesEnParams(ligne<{ tranche: string }>(d).tranche), sexe: 'FEMININ',
                      })}
                    >
                      {valeurBarre('feminin', 'top')}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : vide
            ) : <Skeleton active />}
          </Bloc>
        </Col>

        {/* Départements */}
        <Col xs={24} lg={12}>
          <Bloc titre={t('charts.byDepartment')} hauteur100>
            {stats ? (
              stats.parDepartement.length > 0
                ? barresHorizontales(stats.parDepartement, 'departement', (l) =>
                    versListe({ departement: l.departement }))
                : vide
            ) : <Skeleton active />}
          </Bloc>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {/* Catégories */}
        <Col xs={24} lg={12}>
          <Bloc titre={t('charts.byCategory')} hauteur100>
            {stats ? (
              stats.parCategorie.length > 0
                ? barresHorizontales(
                    stats.parCategorie.map((c) => ({
                      ...c, libelle: tAscp(`options.categoriesAsc.${c.categorie}`, { defaultValue: c.categorie }),
                    })),
                    'libelle',
                    (l) => versListe({ categorie: l.categorie }),
                  )
                : vide
            ) : <Skeleton active />}
          </Bloc>
        </Col>

        {/* Niveau d'éducation */}
        <Col xs={24} lg={12}>
          <Bloc titre={t('charts.byEducation')} hauteur100>
            {stats ? (
              stats.parNiveauScolaire.length > 0
                ? barresHorizontales(
                    stats.parNiveauScolaire.map((n) => ({
                      ...n, libelle: tAscp(`options.niveauScolaire.${n.niveau}`, { defaultValue: n.niveau }),
                    })),
                    'libelle',
                    (l) => versListe({ niveauScolaire: l.niveau }),
                  )
                : vide
            ) : <Skeleton active />}
          </Bloc>
        </Col>
      </Row>

      {/* Recent agents */}
      <Card
        title={<span style={{ fontWeight: 600 }}>{t('table.title')}</span>}
        extra={<Button type="link" onClick={() => versListe({})}>{t('table.seeAll')}</Button>}
        style={CARTE}
      >
        <Table
          dataSource={page?.data ?? []}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          pagination={false}
          size="small"
          scroll={{ x: 'max-content' }}
          style={{ fontSize: 13 }}
        />
      </Card>
    </div>
  );
}

/** Bornes d'âge d'une tranche du graphique, en paramètres d'URL de la liste. */
function bornesEnParams(tranche: string): Record<string, string> {
  const b = bornesTranche(tranche);
  if (!b) return {};
  return {
    ...(b.ageMin != null ? { ageMin: String(b.ageMin) } : {}),
    ...(b.ageMax != null ? { ageMax: String(b.ageMax) } : {}),
  };
}

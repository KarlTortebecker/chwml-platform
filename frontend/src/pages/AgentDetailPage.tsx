import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Descriptions, Tag, Button, Typography, Card, Skeleton, Space,
  Popconfirm, message, Tabs, Table, Empty, Grid, Alert, Result, Steps, Modal, Input,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ArrowLeftOutlined, EditOutlined, CheckCircleOutlined, CloseCircleOutlined, SendOutlined,
  UserOutlined, BookOutlined, BarChartOutlined, TeamOutlined, HistoryOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import { useAgentsStore, type Ascp } from '../store/agents.store';
import { ChampsPersonnalisesLecture } from '../components/ChampsPersonnalisesLecture';
import { useFormulaire } from '../store/formulaire.store';
import { CLE_ORGANISATION, libelleOption } from '../utils/champsPersonnalises';
import { useAuthStore } from '../store/auth.store';
import { HistoriqueAscp } from '../components/HistoriqueAscp';
import { useConnectivite } from '../offline/connectivity';
import dayjs from 'dayjs';
import { BRAND } from '../theme/brand';
import {
  actionsPossibles, COULEUR_STATUT, ORDRE_VALIDATION, peutModifier, statutDe,
  type ActionValidation,
} from '../utils/validationAscp';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const dash = '—';
const fmt = (d?: string | null) => (d ? dayjs(d).format('DD/MM/YYYY') : dash);
const fmtYear = (d?: string | null) => (d ? dayjs(d).format('YYYY') : dash);

const STATUT_COLORS: Record<string, string> = {
  ACTIF: 'green', INACTIF: 'gold', DECEDE: 'red',
};

const descProps = {
  size: 'small' as const,
  column: { xs: 1, sm: 2 } as Record<string, number>,
  labelStyle: { color: '#6b7280', fontWeight: 500 as const, fontSize: 12 },
  contentStyle: { fontSize: 13 },
};

const descProps1 = {
  size: 'small' as const,
  column: 1 as const,
  labelStyle: { color: '#6b7280', fontWeight: 500 as const, fontSize: 12 },
  contentStyle: { fontSize: 13 },
};

function SectionCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card
      title={<span style={{ fontWeight: 600, color: BRAND.primaireTexte, fontSize: 13 }}>{title}</span>}
      style={{ borderRadius: 10, border: '1px solid #f3f4f6', marginBottom: 16 }}
      styles={{ body: { padding: '14px 18px' } }}
    >
      {children}
    </Card>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB I — Identification & Localisation
// ─────────────────────────────────────────────────────────────────────────────
function TabIdentification({ a }: { a: ReturnType<typeof castDetail> }) {
  const { t } = useTranslation('ascp');
  const adresse = a.adresse ?? {};
  const fosa = a.structureRattachementActuelle;
  const f = t('detail.sections.identificationPersonnelle.fields', { returnObjects: true }) as Record<string, string>;
  const c = t('detail.sections.contactsDocuments.fields', { returnObjects: true }) as Record<string, string>;
  const g = t('detail.sections.localisationGeo.fields', { returnObjects: true }) as Record<string, string>;
  const s = t('detail.sections.statutFosa.fields', { returnObjects: true }) as Record<string, string>;

  return (
    <>
      <SectionCard title={t('detail.sections.identificationPersonnelle.title')}>
        <Descriptions {...descProps}>
          <Descriptions.Item label={f.nomComplet} span={2}>{a.nomComplet}</Descriptions.Item>
          <Descriptions.Item label={f.prenomUsuel}>{a.prenom ?? dash}</Descriptions.Item>
          <Descriptions.Item label={f.petitNomLocal}>{a.petitNomLocal ?? dash}</Descriptions.Item>
          <Descriptions.Item label={f.sexe}>
            {a.sexe ? t(`options.sexe.${a.sexe}`, a.sexe as string) : dash}
          </Descriptions.Item>
          <Descriptions.Item label={f.dateNaissance}>{fmt(a.dateNaissance)}</Descriptions.Item>
          <Descriptions.Item label={f.villeNaissance}>{a.villeNaissance ?? dash}</Descriptions.Item>
          <Descriptions.Item label={f.regionNaissance}>{a.regionNaissance ?? dash}</Descriptions.Item>
          <Descriptions.Item label={f.nomMere}>{a.nomMere ?? dash}</Descriptions.Item>
          <Descriptions.Item label={f.regionOrigineDuPere}>{a.regionOrigineDuPere ?? dash}</Descriptions.Item>
          <Descriptions.Item label={f.statutMatrimonial}>
            {a.statutMatrimonial ? t(`options.statutMatrimonial.${a.statutMatrimonial}`, a.statutMatrimonial as string) : dash}
          </Descriptions.Item>
          <Descriptions.Item label={f.nombreEnfants}>
            {a.nombreEnfants != null ? a.nombreEnfants : dash}
          </Descriptions.Item>
          <Descriptions.Item label={f.conditionPhysique}>
            {a.conditionPhysique ? t(`options.conditionPhysique.${a.conditionPhysique}`, a.conditionPhysique as string) : dash}
          </Descriptions.Item>
        </Descriptions>
      </SectionCard>

      <SectionCard title={t('detail.sections.contactsDocuments.title')}>
        <Descriptions {...descProps}>
          <Descriptions.Item label={c.telephonePrincipal}>{a.telephone ?? dash}</Descriptions.Item>
          <Descriptions.Item label={c.telephoneSecondaire}>{a.telephoneSecondaire ?? dash}</Descriptions.Item>
          <Descriptions.Item label={c.email} span={2}>{a.email ?? dash}</Descriptions.Item>
          <Descriptions.Item label={c.numeroCNI}>{a.numeroCNI ?? dash}</Descriptions.Item>
          <Descriptions.Item label={c.dateDelivranceCNI}>{fmt(a.dateDelivranceCNI)}</Descriptions.Item>
          <Descriptions.Item label={c.numeroMinfi}>{a.numeroMinfi ?? dash}</Descriptions.Item>
        </Descriptions>
      </SectionCard>

      <SectionCard title={t('detail.sections.localisationGeo.title')}>
        <Descriptions {...descProps}>
          <Descriptions.Item label={g.regionResidence}>{adresse.region ?? dash}</Descriptions.Item>
          <Descriptions.Item label={g.departement}>{adresse.departement ?? dash}</Descriptions.Item>
          <Descriptions.Item label={g.district}>{adresse.district ?? dash}</Descriptions.Item>
          <Descriptions.Item label={g.arrondissement}>{adresse.arrondissement ?? dash}</Descriptions.Item>
          <Descriptions.Item label={g.commune}>{adresse.commune ?? dash}</Descriptions.Item>
          <Descriptions.Item label={g.aireSante}>{adresse.aireSante ?? dash}</Descriptions.Item>
          <Descriptions.Item label={g.quartierDomicile}>{adresse.quartierDomicile ?? dash}</Descriptions.Item>
        </Descriptions>
      </SectionCard>

      <SectionCard title={t('detail.sections.statutFosa.title')}>
        <Descriptions {...descProps}>
          <Descriptions.Item label={s.statut}>
            <Tag color={STATUT_COLORS[a.statutFonctionnel] ?? 'default'}>
              {a.statutFonctionnel}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label={s.dateEffet}>{fmt(a.dateEffetStatut)}</Descriptions.Item>
          {fosa && (
            <>
              <Descriptions.Item label={s.fosaNom}>{fosa.nom ?? dash}</Descriptions.Item>
              <Descriptions.Item label={s.fosaCode}>{fosa.codeMfl ?? dash}</Descriptions.Item>
              <Descriptions.Item label={s.fosaNiveau}>{fosa.niveau ?? dash}</Descriptions.Item>
              <Descriptions.Item label={s.fosaStatut}>{fosa.statut ?? dash}</Descriptions.Item>
            </>
          )}
        </Descriptions>
      </SectionCard>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB II — Background professionnel & Catégories
// ─────────────────────────────────────────────────────────────────────────────
function TabBackground({ a }: { a: ReturnType<typeof castDetail> }) {
  const { t } = useTranslation('ascp');
  const bg = a.backgroundProfessionnel ?? {};
  const bgFields = t('detail.sections.backgroundPro.fields', { returnObjects: true }) as Record<string, string>;
  const catCol = t('detail.sections.categoriesAscp.columns', { returnObjects: true }) as Record<string, string>;

  const catCols: ColumnsType<AscpCategorie> = [
    {
      title: catCol.categorie,
      dataIndex: 'type',
      render: (v: string, c: AscpCategorie) => (
        <>
          {t(`options.categoriesAsc.${v}`, v)}
          {c.precisionAutre && <Text type="secondary"> : {c.precisionAutre}</Text>}
        </>
      ),
    },
    {
      title: catCol.debut,
      dataIndex: 'anneeDebut',
      width: 110,
      render: (v: string) => fmtYear(v),
    },
    {
      title: catCol.fin,
      dataIndex: 'anneeFin',
      width: 110,
      render: (v: string) => (v ? fmtYear(v) : <Text type="secondary">{t('detail.sections.categoriesAscp.enCours')}</Text>),
    },
  ];

  return (
    <>
      <SectionCard title={t('detail.sections.backgroundPro.title')}>
        <Descriptions {...descProps}>
          <Descriptions.Item label={bgFields.niveauEducation}>
            {bg.niveauScolaire ? t(`options.niveauScolaire.${bg.niveauScolaire}`, bg.niveauScolaire as string) : dash}
          </Descriptions.Item>
          <Descriptions.Item label={bgFields.professionPrincipale}>{bg.professionPrincipale ?? dash}</Descriptions.Item>
          <Descriptions.Item label={bgFields.lieuTravailPrincipal}>{bg.lieuTravailPrincipal ?? dash}</Descriptions.Item>
          <Descriptions.Item label={bgFields.langueLocalePrincipale}>{bg.langueLocalePrincipale ?? dash}</Descriptions.Item>
        </Descriptions>
        {bg.competencesInformatiques?.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <Text style={{ fontSize: 12, color: '#6b7280', fontWeight: 500 }}>{t('detail.sections.backgroundPro.competencesInformatiquesLabel')}</Text>
            <div style={{ marginTop: 6 }}>
              <Space size={4} wrap>
                {(bg.competencesInformatiques as string[]).map((comp: string) => (
                  <Tag key={comp} color="blue" style={{ fontSize: 11 }}>{comp}</Tag>
                ))}
              </Space>
            </div>
          </div>
        )}
      </SectionCard>

      <SectionCard title={t('detail.sections.categoriesAscp.title')}>
        {a.categories?.length > 0 ? (
          <Table<AscpCategorie>
            dataSource={a.categories}
            columns={catCols}
            rowKey="id"
            size="small"
            pagination={false}
          />
        ) : (
          <Empty description={t('detail.sections.categoriesAscp.empty')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </SectionCard>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB III — Parcours de formation
// ─────────────────────────────────────────────────────────────────────────────
function TabFormation({ a }: { a: ReturnType<typeof castDetail> }) {
  const { t } = useTranslation('ascp');
  const parcours = a.parcoursFormation;
  const col = t('detail.sections.formationParcours.columns', { returnObjects: true }) as Record<string, string>;

  const cols: ColumnsType<AscpValidationModule> = [
    {
      title: col.module,
      key: 'module',
      render: (_, r) => r.moduleFormation?.libelle ?? dash,
    },
    {
      title: col.categorie,
      key: 'categorie',
      width: 160,
      render: (_, r) => r.moduleFormation?.categorie ?? <Text type="secondary">—</Text>,
    },
    {
      title: col.anneeValidation,
      dataIndex: 'anneeValidation',
      width: 130,
      render: (v: number | null) => (v ?? dash),
    },
    {
      title: col.statut,
      dataIndex: 'statutCompletion',
      width: 130,
      render: (v: string) => v
        ? <Tag color={v === 'VALIDE' ? 'green' : 'blue'}>{v}</Tag>
        : <Text type="secondary">—</Text>,
    },
  ];

  return (
    <SectionCard title={t('detail.sections.formationParcours.title')}>
      {parcours ? (
        <>
          <Descriptions {...descProps1} style={{ marginBottom: 16 }}>
            <Descriptions.Item label={t('detail.sections.formationParcours.anneeEnrolement')}>
              {parcours.anneeEnrolement ?? dash}
            </Descriptions.Item>
          </Descriptions>
          {parcours.validations?.length > 0 ? (
            <Table<AscpValidationModule>
              dataSource={parcours.validations}
              columns={cols}
              rowKey="id"
              size="small"
              pagination={false}
              scroll={{ x: 'max-content' }}
            />
          ) : (
            <Empty description={t('detail.sections.formationParcours.emptyModules')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
          )}
        </>
      ) : (
        <Empty description={t('detail.sections.formationParcours.emptyParcours')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
      )}
    </SectionCard>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB IV — Suivi, supervision & financement
// ─────────────────────────────────────────────────────────────────────────────
function TabSuivi({ a }: { a: ReturnType<typeof castDetail> }) {
  const { t, i18n } = useTranslation('ascp');
  const langue = i18n.language;
  // Liste des organisations contractuelles réglée par l'administrateur : le code stocké s'écrit en toutes lettres.
  const organisations = useFormulaire((e) => e.base.find((b) => b.cle === CLE_ORGANISATION)?.options);
  const actCol = t('detail.sections.activitesMenees.columns', { returnObjects: true }) as Record<string, string>;
  const supCol = t('detail.sections.supervisions.columns', { returnObjects: true }) as Record<string, string>;
  const finCol = t('detail.sections.financement.columns', { returnObjects: true }) as Record<string, string>;
  const oui = t('detail.sections.financement.oui');
  const non = t('detail.sections.financement.non');
  const enCours = t('detail.sections.financement.enCours');

  const activiteCols: ColumnsType<AscpActivite> = [
    {
      title: actCol.type,
      dataIndex: 'type',
      width: 150,
      render: (v: string) => (
        <Tag color="blue" style={{ fontSize: 11 }}>{t(`options.activiteType.${v}`, v)}</Tag>
      ),
    },
    { title: actCol.libelle, dataIndex: 'libelle' },
    {
      title: actCol.periode,
      dataIndex: 'periode',
      width: 120,
      render: (v: string) => fmt(v),
    },
  ];

  const supervisionCols: ColumnsType<AscpSupervision> = [
    { title: supCol.frequence, dataIndex: 'frequence', render: (v: string) => v ?? dash },
    { title: supCol.entite, dataIndex: 'entiteSuperviseuse', render: (v: string) => v ?? dash },
    { title: supCol.profil, dataIndex: 'profilSuperviseur', render: (v: string) => v ?? dash },
    {
      title: supCol.derniereSupervision,
      dataIndex: 'dateDerniereSupervision',
      width: 160,
      render: (v: string) => fmt(v),
    },
  ];

  const contratCols: ColumnsType<AscpContrat> = [
    {
      title: finCol.motivation,
      dataIndex: 'motivationFinanciere',
      width: 170,
      render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? oui : non}</Tag>,
    },
    {
      title: finCol.montant,
      dataIndex: 'montantMensuel',
      width: 140,
      render: (v: string | null) =>
        v ? <span style={{ fontWeight: 600 }}>{Number(v).toLocaleString('fr-FR')} XAF</span> : dash,
    },
    {
      title: finCol.contractualise,
      dataIndex: 'contractualise',
      width: 130,
      render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? oui : non}</Tag>,
    },
    {
      title: finCol.organisation,
      dataIndex: 'organisationContractuelle',
      render: (v: string | null, c: AscpContrat) => {
        if (!v) return dash;
        const option = organisations?.find((o) => o.valeur === v);
        const nom = option ? libelleOption(option, langue) : v;
        return option?.precision && c.organisationAutrePrecision ? `${nom} : ${c.organisationAutrePrecision}` : nom;
      },
    },
    {
      title: finCol.typeContrat,
      dataIndex: 'typeContrat',
      width: 120,
      render: (v: string) => v ?? dash,
    },
    {
      title: finCol.debut,
      dataIndex: 'debutPriseEnCharge',
      width: 160,
      render: (v: string) => fmt(v),
    },
    {
      title: finCol.fin,
      dataIndex: 'finContrat',
      width: 120,
      render: (v: string) => (v ? fmt(v) : <Text type="secondary">{enCours}</Text>),
    },
  ];

  return (
    <>
      <SectionCard title={t('detail.sections.activitesMenees.title')}>
        {a.activites?.length > 0 ? (
          <Table<AscpActivite>
            dataSource={a.activites}
            columns={activiteCols}
            rowKey="id"
            size="small"
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        ) : (
          <Empty description={t('detail.sections.activitesMenees.empty')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </SectionCard>

      <SectionCard title={t('detail.sections.supervisions.title')}>
        {a.supervisions?.length > 0 ? (
          <Table<AscpSupervision>
            dataSource={a.supervisions}
            columns={supervisionCols}
            rowKey="id"
            size="small"
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        ) : (
          <Empty description={t('detail.sections.supervisions.empty')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </SectionCard>

      <SectionCard title={t('detail.sections.financement.title')}>
        {a.contrats?.length > 0 ? (
          <Table<AscpContrat>
            dataSource={a.contrats}
            columns={contratCols}
            rowKey="id"
            size="small"
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        ) : (
          <Empty description={t('detail.sections.financement.empty')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </SectionCard>

      <SectionCard title={t('detail.sections.difficultes.title')}>
        {a.difficultes?.length > 0 ? (
          <Space direction="vertical" style={{ width: '100%' }} size={8}>
            {a.difficultes.map((d) => (
              <div key={d.id} style={{
                padding: '10px 14px', borderRadius: 8,
                border: '1px solid #fdf0a0', background: '#fffce6',
              }}>
                <Text strong style={{ fontSize: 13, color: '#6b5300' }}>{d.type}</Text>
                {d.descriptif && (
                  <div style={{ fontSize: 12, color: '#594400', marginTop: 4 }}>{d.descriptif}</div>
                )}
              </div>
            ))}
          </Space>
        ) : (
          <Empty description={t('detail.sections.difficultes.empty')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </SectionCard>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Types locaux pour les données enrichies
// ─────────────────────────────────────────────────────────────────────────────
interface AscpCategorie { id: string; type: string; anneeDebut: string | null; anneeFin: string | null; precisionAutre?: string | null; }
interface AscpValidationModule {
  id: string;
  anneeValidation: number | null;
  statutCompletion: string;
  moduleFormation?: { libelle: string; categorie?: string };
}
interface AscpActivite { id: string; type: string; libelle: string; periode: string | null; }
interface AscpSupervision {
  id: string;
  frequence: string;
  dateDerniereSupervision: string | null;
  entiteSuperviseuse: string;
  profilSuperviseur: string;
}
interface AscpContrat {
  id: string;
  motivationFinanciere: boolean;
  montantMensuel: string | null;
  contractualise: boolean;
  organisationContractuelle: string;
  organisationAutrePrecision?: string | null;
  debutPriseEnCharge: string | null;
  finContrat: string | null;
  typeContrat: string | null;
}
interface AscpDifficulte { id: string; type: string; descriptif: string | null; }

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AscpDetail = Ascp & Record<string, any> & {
  backgroundProfessionnel: Record<string, any>;
  adresse: Record<string, any>;
  structureRattachementActuelle: Record<string, any> | null;
  categories: AscpCategorie[];
  parcoursFormation: {
    anneeEnrolement: number | null;
    validations: AscpValidationModule[];
  } | null;
  activites: AscpActivite[];
  supervisions: AscpSupervision[];
  contrats: AscpContrat[];
  difficultes: AscpDifficulte[];
};

function castDetail(raw: unknown): AscpDetail {
  return raw as AscpDetail;
}

// ─────────────────────────────────────────────────────────────────────────────
// Page principale
// ─────────────────────────────────────────────────────────────────────────────
export function AgentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation('ascp');
  const { selected, selectedSource, ficheIndisponible, isLoading, fetchOne, transiterAgent } = useAgentsStore();
  const enLigne = useConnectivite((s) => s.enLigne);
  const { hasPermission } = useAuthStore();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [rejetOuvert, setRejetOuvert] = useState(false);
  const [motif, setMotif] = useState('');
  const [enCoursAction, setEnCoursAction] = useState(false);
  const permet = (p: string) => hasPermission(p as Parameters<typeof hasPermission>[0]);

  useEffect(() => { if (id) fetchOne(id); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (ficheIndisponible) {
    return (
      <Result
        status="warning"
        title={t('detail.offlineUnavailable.title')}
        subTitle={t('detail.offlineUnavailable.subtitle')}
        extra={<Button onClick={() => navigate('/agents')}>{t('detail.offlineUnavailable.back')}</Button>}
      />
    );
  }

  if (isLoading || !selected) {
    return (
      <div style={{ paddingBottom: 40 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/agents')} style={{ marginBottom: 20 }}>
          {t('detail.back')}
        </Button>
        <Skeleton active paragraph={{ rows: 10 }} />
      </div>
    );
  }

  const a = castDetail(selected);
  const enAttente = (a as { _pending?: number })._pending === 1;
  const copieLe = (a as { _syncedAt?: number })._syncedAt;

  // Chaîne de validation : ce que cet utilisateur peut faire maintenant, et si
  // la fiche lui est encore ouverte en modification.
  const statut = statutDe(a);
  const actions = actionsPossibles(statut, permet);
  const canEdit = permet('ASCP_UPDATE') && peutModifier(statut, permet);
  const verrouille = permet('ASCP_UPDATE') && !peutModifier(statut, permet);

  const lancer = async (action: ActionValidation, motifRejet?: string) => {
    setEnCoursAction(true);
    try {
      await transiterAgent(a.id, action, motifRejet);
      message.success(t(`detail.validation.messages.${action}`));
      if (action === 'rejeter') { setRejetOuvert(false); setMotif(''); }
    } catch (e) {
      const m = (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
      message.error(typeof m === 'string' ? m : Array.isArray(m) ? m.join(' ; ') : t('detail.validation.horsLigne'));
    } finally {
      setEnCoursAction(false);
    }
  };
  const indiceEtape = statut === 'A_CORRIGER' ? 0 : ORDRE_VALIDATION.indexOf(statut);

  const tabItems = [
    {
      key: 'identification',
      label: (
        <span>
          <UserOutlined style={{ marginRight: 6 }} />
          {isMobile ? t('detail.tabs.identification.short') : t('detail.tabs.identification.full')}
        </span>
      ),
      children: (
        <>
          <TabIdentification a={a} />
          <ChampsPersonnalisesLecture fiche={a} valeurs={a.champsPersonnalises as Record<string, unknown> | undefined} sections={['IDENTIFICATION', 'LOCALISATION']} />
        </>
      ),
    },
    {
      key: 'background',
      label: (
        <span>
          <TeamOutlined style={{ marginRight: 6 }} />
          {isMobile ? t('detail.tabs.background.short') : t('detail.tabs.background.full')}
        </span>
      ),
      children: (
        <>
          <TabBackground a={a} />
          <ChampsPersonnalisesLecture fiche={a} valeurs={a.champsPersonnalises as Record<string, unknown> | undefined} sections={['PROFESSIONNEL']} />
        </>
      ),
    },
    {
      key: 'formation',
      label: (
        <span>
          <BookOutlined style={{ marginRight: 6 }} />
          {isMobile ? t('detail.tabs.formation.short') : t('detail.tabs.formation.full')}
        </span>
      ),
      children: (
        <>
          <TabFormation a={a} />
          <ChampsPersonnalisesLecture fiche={a} valeurs={a.champsPersonnalises as Record<string, unknown> | undefined} sections={['FORMATION']} />
        </>
      ),
    },
    {
      key: 'suivi',
      label: (
        <span>
          <BarChartOutlined style={{ marginRight: 6 }} />
          {isMobile ? t('detail.tabs.suivi.short') : t('detail.tabs.suivi.full')}
        </span>
      ),
      children: (
        <>
          <TabSuivi a={a} />
          <ChampsPersonnalisesLecture fiche={a} valeurs={a.champsPersonnalises as Record<string, unknown> | undefined} sections={['SUIVI']} />
        </>
      ),
    },
    {
      key: 'historique',
      label: (
        <span>
          <HistoryOutlined style={{ marginRight: 6 }} />
          {isMobile ? t('detail.tabs.historique.short') : t('detail.tabs.historique.full')}
        </span>
      ),
      children: enLigne && !a._pending
        ? <HistoriqueAscp ascpId={a.id as string} />
        : <Empty description={t('detail.offlineHistory')} image={Empty.PRESENTED_IMAGE_SIMPLE} />,
    },
  ];

  return (
    <div style={{ paddingBottom: 60 }}>
      {enAttente && (
        <Alert
          type="warning" showIcon style={{ marginBottom: 12, borderRadius: 8 }}
          message={t('detail.offline.pending')}
        />
      )}
      {!enAttente && selectedSource === 'local' && (
        <Alert
          type="info" showIcon style={{ marginBottom: 12, borderRadius: 8 }}
          message={t('detail.offline.copy', { date: copieLe ? dayjs(copieLe).format('DD/MM/YYYY HH:mm') : dash })}
        />
      )}

      {/* ── Header ── */}
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        alignItems: 'flex-start', marginBottom: 20, gap: 12,
        flexWrap: isMobile ? 'wrap' : 'nowrap',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/agents')} />
          <div style={{ minWidth: 0 }}>
            <Title level={isMobile ? 4 : 3} style={{ margin: '0 0 4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {a.nomComplet}
            </Title>
            <Space size={6} wrap>
              {a.codeAscp && (
                <Text code style={{ fontSize: 12, color: BRAND.primaireTexte }}>{a.codeAscp}</Text>
              )}
              <Tag color={STATUT_COLORS[a.statutFonctionnel] ?? 'default'} style={{ margin: 0 }}>
                {a.statutFonctionnel}
              </Tag>
              <Tag color={COULEUR_STATUT[statut]} style={{ margin: 0 }}>
                {t(`options.statutValidation.${statut}`)}
              </Tag>
            </Space>
          </div>
        </div>

        <Space wrap style={{ flexShrink: 0 }}>
          {actions
            .filter((x) => x !== 'rejeter')
            .map((x) => (
              <Popconfirm
                key={x}
                title={t(`detail.validation.confirm.${x}`)}
                okText={t('detail.validation.confirm.ok')}
                cancelText={t('detail.validation.confirm.cancel')}
                onConfirm={() => lancer(x)}
              >
                <Button
                  type={x === 'soumettre' ? 'default' : 'primary'}
                  icon={x === 'soumettre' ? <SendOutlined /> : <CheckCircleOutlined />}
                  loading={enCoursAction}
                  disabled={!enLigne || enAttente}
                  style={{ borderRadius: 8, ...(x === 'soumettre' ? { borderColor: BRAND.primaire, color: BRAND.primaireTexte } : { background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }) }}
                >
                  {isMobile ? null : t(`detail.validation.actions.${x}`)}
                </Button>
              </Popconfirm>
            ))}
          {actions.includes('rejeter') && (
            <Button
              icon={<CloseCircleOutlined />} danger
              disabled={!enLigne || enAttente}
              onClick={() => setRejetOuvert(true)}
              style={{ borderRadius: 8 }}
            >
              {isMobile ? null : t('detail.validation.actions.rejeter')}
            </Button>
          )}
          {canEdit && (
            <Button
              type="primary" icon={<EditOutlined />}
              onClick={() => navigate(`/agents/${a.id}/edit`)}
              style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre, borderRadius: 8 }}
            >
              {isMobile ? null : t('detail.actions.edit')}
            </Button>
          )}
        </Space>
      </div>

      {statut === 'A_CORRIGER' && a.motifRejet && (
        <Alert
          type="error" showIcon style={{ marginBottom: 12, borderRadius: 8 }}
          message={t('detail.validation.motifRejet', { motif: String(a.motifRejet) })}
        />
      )}
      {verrouille && (
        <Alert type="info" showIcon style={{ marginBottom: 12, borderRadius: 8 }} message={t('detail.validation.verrou')} />
      )}

      {/* ── Chaîne de validation ── */}
      <Card
        size="small" style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginBottom: 16 }}
        styles={{ body: { padding: isMobile ? '10px 12px' : '12px 20px' } }}
      >
        <Steps
          size="small"
          current={statut === 'VALIDEE' ? 4 : indiceEtape}
          status={statut === 'A_CORRIGER' ? 'error' : 'process'}
          items={(t('detail.validation.steps', { returnObjects: true }) as string[]).map((title) => ({ title }))}
          responsive={false}
        />
      </Card>

      {/* ── Méta-données ── */}
      <div style={{
        display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap',
        fontSize: 12, color: '#6b7280',
      }}>
        <span>{t('detail.meta.createdAt', { date: a.createdAt ? dayjs(a.createdAt).format('DD/MM/YYYY HH:mm') : dash })}</span>
        <span>·</span>
        <span>{t('detail.meta.updatedAt', { date: a.updatedAt ? dayjs(a.updatedAt).format('DD/MM/YYYY HH:mm') : dash })}</span>
      </div>

      {/* ── Onglets ── */}
      <Card style={{ borderRadius: 12, border: '1px solid #f3f4f6' }} styles={{ body: { padding: isMobile ? '12px 10px' : '16px 24px' } }}>
        <Tabs
          items={tabItems}
          defaultActiveKey="identification"
          size={isMobile ? 'small' : 'middle'}
          style={{ minHeight: 300 }}
        />
      </Card>
      <Modal
        open={rejetOuvert}
        title={t('detail.validation.rejectModal.title')}
        okText={t('detail.validation.rejectModal.ok')}
        cancelText={t('detail.validation.rejectModal.cancel')}
        okButtonProps={{ danger: true, disabled: motif.trim().length < 3, loading: enCoursAction }}
        onOk={() => lancer('rejeter', motif.trim())}
        onCancel={() => { setRejetOuvert(false); setMotif(''); }}
      >
        <Text type="secondary" style={{ display: 'block', marginBottom: 6 }}>
          {t('detail.validation.rejectModal.motifLabel')}
        </Text>
        <Input.TextArea
          rows={4} maxLength={1000} showCount autoFocus
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
          placeholder={t('detail.validation.rejectModal.motifPlaceholder')}
        />
      </Modal>
    </div>
  );
}

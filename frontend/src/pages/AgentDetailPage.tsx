import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Descriptions, Tag, Button, Typography, Card, Skeleton, Space,
  Popconfirm, message, Tabs, Table, Empty, Grid,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ArrowLeftOutlined, EditOutlined, CheckCircleOutlined, CloseCircleOutlined,
  UserOutlined, BookOutlined, BarChartOutlined, TeamOutlined, HistoryOutlined,
} from '@ant-design/icons';
import { useAgentsStore, type Ascp } from '../store/agents.store';
import { useAuthStore } from '../store/auth.store';
import { HistoriqueAscp } from '../components/HistoriqueAscp';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const dash = '—';
const fmt = (d?: string | null) => (d ? dayjs(d).format('DD/MM/YYYY') : dash);
const fmtYear = (d?: string | null) => (d ? dayjs(d).format('YYYY') : dash);

const STATUT_COLORS: Record<string, string> = {
  ACTIF: 'green', INACTIF: 'orange', DECEDE: 'red',
};

const STATUT_MATRIMONIAL_LABELS: Record<string, string> = {
  CELIBATAIRE: 'Célibataire', MARIE: 'Marié(e)', MARIAGE_COUTUMIER: 'Mariage coutumier',
  UNION_LIBRE: 'Union libre', DIVORCE: 'Divorcé(e)', SEPARE: 'Séparé(e)', VEUF: 'Veuf/Veuve',
};

const NIVEAU_LABELS: Record<string, string> = {
  NON_SCOLARISE: 'Non scolarisé', CEPE: 'CEPE', BEPC: 'BEPC', PROBATOIRE: 'Probatoire',
  BACCALAUREAT: 'Baccalauréat', BTS: 'BTS', LICENCE: 'Licence', MAITRISE: 'Maîtrise',
  DOCTORAT: 'Doctorat',
};

const CATEGORIE_LABELS: Record<string, string> = {
  ASCP: 'ASCp', ACCRA: 'ACCRA', APS: 'APS', PERE_EDUCATEUR: 'Père éducateur',
  MERE_NAVIGATEUR: 'Mère navigateur', RELAIS_COMMUNAUTAIRE: 'Relais communautaire', AUTRE: 'Autre',
};

const ACTIVITE_LABELS: Record<string, string> = {
  CURATIVE: 'Curative', PREVENTIVE: 'Préventive', PROMOTIONNELLE: 'Promotionnelle',
  REHABILITATION: 'Réhabilitation', RAPPORTAGE: 'Rapportage', REFERENCE: 'Référence',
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
      title={<span style={{ fontWeight: 600, color: '#0d4f3c', fontSize: 13 }}>{title}</span>}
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
  const adresse = a.adresse ?? {};
  const fosa = a.structureRattachementActuelle;

  return (
    <>
      <SectionCard title="Identification personnelle">
        <Descriptions {...descProps}>
          <Descriptions.Item label="Nom complet" span={2}>{a.nomComplet}</Descriptions.Item>
          <Descriptions.Item label="Prénom usuel">{a.prenom ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Petit nom local">{a.petitNomLocal ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Sexe">
            {a.sexe === 'MASCULIN' ? 'Masculin' : a.sexe === 'FEMININ' ? 'Féminin' : dash}
          </Descriptions.Item>
          <Descriptions.Item label="Date de naissance">{fmt(a.dateNaissance)}</Descriptions.Item>
          <Descriptions.Item label="Ville de naissance">{a.villeNaissance ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Région de naissance">{a.regionNaissance ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Nom de la mère">{a.nomMere ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Région d'origine du père">{a.regionOrigineDuPere ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Statut matrimonial">
            {a.statutMatrimonial ? (STATUT_MATRIMONIAL_LABELS[a.statutMatrimonial] ?? a.statutMatrimonial) : dash}
          </Descriptions.Item>
          <Descriptions.Item label="Nombre d'enfants">
            {a.nombreEnfants != null ? a.nombreEnfants : dash}
          </Descriptions.Item>
          <Descriptions.Item label="Condition physique">
            {a.conditionPhysique === 'HANDICAPE' ? 'Handicapé(e)' : a.conditionPhysique === 'NORMAL' ? 'Normal' : dash}
          </Descriptions.Item>
        </Descriptions>
      </SectionCard>

      <SectionCard title="Contacts & documents">
        <Descriptions {...descProps}>
          <Descriptions.Item label="Téléphone principal">{a.telephone ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Téléphone secondaire">{a.telephoneSecondaire ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Email" span={2}>{a.email ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Numéro CNI">{a.numeroCNI ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Date délivrance CNI">{fmt(a.dateDelivranceCNI)}</Descriptions.Item>
          <Descriptions.Item label="N° MINFI / solde">{a.numeroMinfi ?? dash}</Descriptions.Item>
        </Descriptions>
      </SectionCard>

      <SectionCard title="Localisation géographique">
        <Descriptions {...descProps}>
          <Descriptions.Item label="Région de résidence">{adresse.region ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Quartier de domicile">{adresse.quartierDomicile ?? dash}</Descriptions.Item>
        </Descriptions>
      </SectionCard>

      <SectionCard title="Statut fonctionnel & FOSA">
        <Descriptions {...descProps}>
          <Descriptions.Item label="Statut">
            <Tag color={STATUT_COLORS[a.statutFonctionnel] ?? 'default'}>
              {a.statutFonctionnel}
            </Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Date d'effet">{fmt(a.dateEffetStatut)}</Descriptions.Item>
          {fosa && (
            <>
              <Descriptions.Item label="FOSA — Nom">{fosa.nom ?? dash}</Descriptions.Item>
              <Descriptions.Item label="FOSA — Code MFL">{fosa.codeMfl ?? dash}</Descriptions.Item>
              <Descriptions.Item label="FOSA — Niveau">{fosa.niveau ?? dash}</Descriptions.Item>
              <Descriptions.Item label="FOSA — Statut">{fosa.statut ?? dash}</Descriptions.Item>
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
  const bg = a.backgroundProfessionnel ?? {};

  const catCols: ColumnsType<AscpCategorie> = [
    {
      title: 'Catégorie',
      dataIndex: 'type',
      render: (v: string) => CATEGORIE_LABELS[v] ?? v,
    },
    {
      title: 'Début',
      dataIndex: 'anneeDebut',
      width: 110,
      render: (v: string) => fmtYear(v),
    },
    {
      title: 'Fin',
      dataIndex: 'anneeFin',
      width: 110,
      render: (v: string) => (v ? fmtYear(v) : <Text type="secondary">En cours</Text>),
    },
  ];

  return (
    <>
      <SectionCard title="Background professionnel">
        <Descriptions {...descProps}>
          <Descriptions.Item label="Niveau d'éducation">
            {bg.niveauScolaire ? (NIVEAU_LABELS[bg.niveauScolaire] ?? bg.niveauScolaire) : dash}
          </Descriptions.Item>
          <Descriptions.Item label="Profession principale">{bg.professionPrincipale ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Lieu de travail principal">{bg.lieuTravailPrincipal ?? dash}</Descriptions.Item>
          <Descriptions.Item label="Langue locale principale">{bg.langueLocalePrincipale ?? dash}</Descriptions.Item>
        </Descriptions>
        {bg.competencesInformatiques?.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <Text style={{ fontSize: 12, color: '#6b7280', fontWeight: 500 }}>Compétences informatiques</Text>
            <div style={{ marginTop: 6 }}>
              <Space size={4} wrap>
                {(bg.competencesInformatiques as string[]).map((c: string) => (
                  <Tag key={c} color="blue" style={{ fontSize: 11 }}>{c}</Tag>
                ))}
              </Space>
            </div>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Catégories ASCp">
        {a.categories?.length > 0 ? (
          <Table<AscpCategorie>
            dataSource={a.categories}
            columns={catCols}
            rowKey="id"
            size="small"
            pagination={false}
          />
        ) : (
          <Empty description="Aucune catégorie enregistrée" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </SectionCard>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB III — Parcours de formation
// ─────────────────────────────────────────────────────────────────────────────
function TabFormation({ a }: { a: ReturnType<typeof castDetail> }) {
  const parcours = a.parcoursFormation;

  const cols: ColumnsType<AscpValidationModule> = [
    {
      title: 'Module',
      key: 'module',
      render: (_, r) => r.moduleFormation?.libelle ?? dash,
    },
    {
      title: 'Catégorie',
      key: 'categorie',
      width: 160,
      render: (_, r) => r.moduleFormation?.categorie ?? <Text type="secondary">—</Text>,
    },
    {
      title: 'Année validation',
      dataIndex: 'anneeValidation',
      width: 130,
      render: (v: number | null) => (v ?? dash),
    },
    {
      title: 'Statut',
      dataIndex: 'statutCompletion',
      width: 130,
      render: (v: string) => v
        ? <Tag color={v === 'VALIDE' ? 'green' : 'blue'}>{v}</Tag>
        : <Text type="secondary">—</Text>,
    },
  ];

  return (
    <SectionCard title="Parcours de formation">
      {parcours ? (
        <>
          <Descriptions {...descProps1} style={{ marginBottom: 16 }}>
            <Descriptions.Item label="Année d'enrôlement">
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
            <Empty description="Aucun module validé" image={Empty.PRESENTED_IMAGE_SIMPLE} />
          )}
        </>
      ) : (
        <Empty description="Parcours de formation non renseigné" image={Empty.PRESENTED_IMAGE_SIMPLE} />
      )}
    </SectionCard>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// TAB IV — Suivi, supervision & financement
// ─────────────────────────────────────────────────────────────────────────────
function TabSuivi({ a }: { a: ReturnType<typeof castDetail> }) {
  const activiteCols: ColumnsType<AscpActivite> = [
    {
      title: 'Type',
      dataIndex: 'type',
      width: 150,
      render: (v: string) => (
        <Tag color="geekblue" style={{ fontSize: 11 }}>{ACTIVITE_LABELS[v] ?? v}</Tag>
      ),
    },
    { title: 'Libellé', dataIndex: 'libelle' },
    {
      title: 'Période',
      dataIndex: 'periode',
      width: 120,
      render: (v: string) => fmt(v),
    },
  ];

  const supervisionCols: ColumnsType<AscpSupervision> = [
    { title: 'Fréquence', dataIndex: 'frequence', render: (v: string) => v ?? dash },
    { title: 'Entité superviseuse', dataIndex: 'entiteSuperviseuse', render: (v: string) => v ?? dash },
    { title: 'Profil superviseur', dataIndex: 'profilSuperviseur', render: (v: string) => v ?? dash },
    {
      title: 'Dernière supervision',
      dataIndex: 'dateDerniereSupervision',
      width: 160,
      render: (v: string) => fmt(v),
    },
  ];

  const contratCols: ColumnsType<AscpContrat> = [
    {
      title: 'Motivation financière',
      dataIndex: 'motivationFinanciere',
      width: 170,
      render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? 'Oui' : 'Non'}</Tag>,
    },
    {
      title: 'Montant mensuel',
      dataIndex: 'montantMensuel',
      width: 140,
      render: (v: string | null) =>
        v ? <span style={{ fontWeight: 600 }}>{Number(v).toLocaleString('fr-FR')} XAF</span> : dash,
    },
    {
      title: 'Contractualisé',
      dataIndex: 'contractualise',
      width: 130,
      render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? 'Oui' : 'Non'}</Tag>,
    },
    { title: 'Organisation', dataIndex: 'organisationContractuelle', render: (v: string) => v ?? dash },
    {
      title: 'Type contrat',
      dataIndex: 'typeContrat',
      width: 120,
      render: (v: string) => v ?? dash,
    },
    {
      title: 'Début prise en charge',
      dataIndex: 'debutPriseEnCharge',
      width: 160,
      render: (v: string) => fmt(v),
    },
    {
      title: 'Fin contrat',
      dataIndex: 'finContrat',
      width: 120,
      render: (v: string) => (v ? fmt(v) : <Text type="secondary">En cours</Text>),
    },
  ];

  return (
    <>
      <SectionCard title="Activités menées">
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
          <Empty description="Aucune activité enregistrée" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </SectionCard>

      <SectionCard title="Supervisions">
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
          <Empty description="Aucune supervision enregistrée" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </SectionCard>

      <SectionCard title="Financement & Contrats">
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
          <Empty description="Aucun contrat enregistré" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </SectionCard>

      <SectionCard title="Difficultés rencontrées">
        {a.difficultes?.length > 0 ? (
          <Space direction="vertical" style={{ width: '100%' }} size={8}>
            {a.difficultes.map((d) => (
              <div key={d.id} style={{
                padding: '10px 14px', borderRadius: 8,
                border: '1px solid #fde68a', background: '#fffbeb',
              }}>
                <Text strong style={{ fontSize: 13, color: '#92400e' }}>{d.type}</Text>
                {d.descriptif && (
                  <div style={{ fontSize: 12, color: '#78350f', marginTop: 4 }}>{d.descriptif}</div>
                )}
              </div>
            ))}
          </Space>
        ) : (
          <Empty description="Aucune difficulté enregistrée" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        )}
      </SectionCard>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Types locaux pour les données enrichies
// ─────────────────────────────────────────────────────────────────────────────
interface AscpCategorie { id: string; type: string; anneeDebut: string | null; anneeFin: string | null; }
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
  const { selected, isLoading, fetchOne, validerAgent, rejeterAgent } = useAgentsStore();
  const { hasRole } = useAuthStore();
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const canEdit = hasRole('ADMIN_NATIONAL') || hasRole('EQUIPE_CADRE_DISTRICT') || hasRole('ADMIN') || hasRole('AGENT_SAISIE');
  const canValidate = hasRole('ADMIN_NATIONAL') || hasRole('POINT_FOCAL_REGIONAL');

  useEffect(() => { if (id) fetchOne(id); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (isLoading || !selected) {
    return (
      <div style={{ paddingBottom: 40 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/agents')} style={{ marginBottom: 20 }}>
          Retour
        </Button>
        <Skeleton active paragraph={{ rows: 10 }} />
      </div>
    );
  }

  const a = castDetail(selected);

  const tabItems = [
    {
      key: 'identification',
      label: (
        <span>
          <UserOutlined style={{ marginRight: 6 }} />
          {isMobile ? 'ID' : 'Identification'}
        </span>
      ),
      children: <TabIdentification a={a} />,
    },
    {
      key: 'background',
      label: (
        <span>
          <TeamOutlined style={{ marginRight: 6 }} />
          {isMobile ? 'BG' : 'Background'}
        </span>
      ),
      children: <TabBackground a={a} />,
    },
    {
      key: 'formation',
      label: (
        <span>
          <BookOutlined style={{ marginRight: 6 }} />
          {isMobile ? 'Formation' : 'Formation'}
        </span>
      ),
      children: <TabFormation a={a} />,
    },
    {
      key: 'suivi',
      label: (
        <span>
          <BarChartOutlined style={{ marginRight: 6 }} />
          {isMobile ? 'Suivi' : 'Suivi & Financement'}
        </span>
      ),
      children: <TabSuivi a={a} />,
    },
    {
      key: 'historique',
      label: (
        <span>
          <HistoryOutlined style={{ marginRight: 6 }} />
          {isMobile ? 'Histo.' : 'Historique'}
        </span>
      ),
      children: <HistoriqueAscp ascpId={a.id as string} />,
    },
  ];

  return (
    <div style={{ paddingBottom: 60 }}>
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
                <Text code style={{ fontSize: 12, color: '#0d4f3c' }}>{a.codeAscp}</Text>
              )}
              <Tag color={STATUT_COLORS[a.statutFonctionnel] ?? 'default'} style={{ margin: 0 }}>
                {a.statutFonctionnel}
              </Tag>
              {a.valide
                ? <Tag color="green" style={{ margin: 0 }}>✓ Validée</Tag>
                : <Tag color="default" style={{ margin: 0 }}>Brouillon</Tag>
              }
            </Space>
          </div>
        </div>

        <Space wrap style={{ flexShrink: 0 }}>
          {canValidate && !a.valide && (
            <Popconfirm
              title="Valider cette fiche ASCp ?"
              description="La fiche passera du statut Brouillon à Validée."
              okText="Valider" cancelText="Annuler"
              onConfirm={async () => {
                await validerAgent(a.id);
                message.success('Fiche validée');
              }}
            >
              <Button
                icon={<CheckCircleOutlined />}
                style={{ borderRadius: 8, borderColor: '#0d4f3c', color: '#0d4f3c' }}
              >
                {isMobile ? null : 'Valider'}
              </Button>
            </Popconfirm>
          )}
          {canValidate && a.valide && (
            <Popconfirm
              title="Rejeter cette fiche ?"
              description="La fiche repassera en Brouillon."
              okText="Rejeter" cancelText="Annuler" okButtonProps={{ danger: true }}
              onConfirm={async () => {
                await rejeterAgent(a.id);
                message.warning('Fiche repassée en brouillon');
              }}
            >
              <Button icon={<CloseCircleOutlined />} danger style={{ borderRadius: 8 }}>
                {isMobile ? null : 'Rejeter'}
              </Button>
            </Popconfirm>
          )}
          {canEdit && (
            <Button
              type="primary" icon={<EditOutlined />}
              onClick={() => navigate(`/agents/${a.id}/edit`)}
              style={{ background: '#0d4f3c', borderColor: '#0d4f3c', borderRadius: 8 }}
            >
              {isMobile ? null : 'Modifier'}
            </Button>
          )}
        </Space>
      </div>

      {/* ── Méta-données ── */}
      <div style={{
        display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap',
        fontSize: 12, color: '#6b7280',
      }}>
        <span>Créé le {a.createdAt ? dayjs(a.createdAt).format('DD/MM/YYYY HH:mm') : dash}</span>
        <span>·</span>
        <span>Modifié le {a.updatedAt ? dayjs(a.updatedAt).format('DD/MM/YYYY HH:mm') : dash}</span>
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
    </div>
  );
}

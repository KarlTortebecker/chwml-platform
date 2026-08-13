import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Descriptions, Tag, Button, Typography, Card, Row, Col, Skeleton, Space, Divider,
  Popconfirm, message,
} from 'antd';
import { ArrowLeftOutlined, EditOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { useAgentsStore, type Ascp } from '../store/agents.store';
import { useAuthStore } from '../store/auth.store';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

const dash = '—';
const fmt = (d?: string | null) => d ? dayjs(d).format('DD/MM/YYYY') : dash;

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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card
      title={<span style={{ fontWeight: 600, color: '#0d4f3c', fontSize: 14 }}>{title}</span>}
      style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginBottom: 16 }}
      styles={{ body: { padding: '16px 20px' } }}
    >
      {children}
    </Card>
  );
}

const descProps = {
  column: 2 as const,
  size: 'small' as const,
  labelStyle: { color: '#6b7280', fontWeight: 500, fontSize: 12 },
  contentStyle: { fontSize: 13 },
};

export function AgentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { selected, isLoading, fetchOne, validerAgent, rejeterAgent } = useAgentsStore();
  const { hasRole } = useAuthStore();
  const canEdit = hasRole('ADMIN_NATIONAL') || hasRole('EQUIPE_CADRE_DISTRICT') || hasRole('ADMIN') || hasRole('AGENT_SAISIE');
  const canValidate = hasRole('ADMIN_NATIONAL') || hasRole('POINT_FOCAL_REGIONAL');

  useEffect(() => { if (id) fetchOne(id); }, [id]);

  if (isLoading || !selected) {
    return (
      <div style={{ paddingBottom: 40 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/agents')} style={{ marginBottom: 20 }}>
          Retour
        </Button>
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  // Cast to any for nested objects (adresse, backgroundProfessionnel) returned by API
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const a = selected as any as Ascp & Record<string, any>;
  const bg = a.backgroundProfessionnel ?? {};
  const adresse = a.adresse ?? {};
  const fosa = a.structureRattachementActuelle;

  return (
    <div style={{ paddingBottom: 60 }}>
      {/* ── Header ─────────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/agents')} />
          <div>
            <Title level={3} style={{ margin: '0 0 4px' }}>{a.nomComplet}</Title>
            <Space size={6} wrap>
              {a.codeAscp && (
                <Text code style={{ fontSize: 13, color: '#0d4f3c' }}>{a.codeAscp}</Text>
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
        <Space>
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
              <Button icon={<CheckCircleOutlined />}
                style={{ borderRadius: 8, borderColor: '#0d4f3c', color: '#0d4f3c' }}
              >
                Valider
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
                Rejeter
              </Button>
            </Popconfirm>
          )}
          {canEdit && (
            <Button
              type="primary" icon={<EditOutlined />}
              onClick={() => navigate(`/agents/${a.id}/edit`)}
              style={{ background: '#0d4f3c', borderColor: '#0d4f3c', borderRadius: 8 }}
            >
              Modifier
            </Button>
          )}
        </Space>
      </div>

      <Row gutter={16}>
        {/* ── Colonne principale ────────────────────────────────── */}
        <Col xs={24} lg={16}>

          <Section title="1. Identification">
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
            <Divider style={{ margin: '12px 0' }} />
            <Descriptions {...descProps}>
              <Descriptions.Item label="Téléphone principal">{a.telephone ?? dash}</Descriptions.Item>
              <Descriptions.Item label="Téléphone secondaire">{a.telephoneSecondaire ?? dash}</Descriptions.Item>
              <Descriptions.Item label="Email">{a.email ?? dash}</Descriptions.Item>
              <Descriptions.Item label="Numéro CNI">{a.numeroCNI ?? dash}</Descriptions.Item>
              <Descriptions.Item label="Date délivrance CNI">{fmt(a.dateDelivranceCNI)}</Descriptions.Item>
              <Descriptions.Item label="N° MINFI / solde">{a.numeroMinfi ?? dash}</Descriptions.Item>
            </Descriptions>
          </Section>

          <Section title="2. Localisation géographique">
            <Descriptions {...descProps}>
              <Descriptions.Item label="Région de résidence">
                {adresse.region ?? dash}
              </Descriptions.Item>
              <Descriptions.Item label="Quartier de domicile">
                {adresse.quartierDomicile ?? dash}
              </Descriptions.Item>
            </Descriptions>
            <Text type="secondary" style={{ fontSize: 11 }}>
              Le district et l'aire de santé seront déduits automatiquement depuis la hiérarchie MFL (fonctionnalité à venir).
            </Text>
          </Section>

          <Section title="3. Background professionnel">
            <Descriptions {...descProps}>
              <Descriptions.Item label="Niveau d'éducation">
                {bg.niveauScolaire ? (NIVEAU_LABELS[bg.niveauScolaire] ?? bg.niveauScolaire) : dash}
              </Descriptions.Item>
              <Descriptions.Item label="Profession principale">{bg.professionPrincipale ?? dash}</Descriptions.Item>
              <Descriptions.Item label="Lieu de travail principal">{bg.lieuTravailPrincipal ?? dash}</Descriptions.Item>
              <Descriptions.Item label="Langue locale principale">{bg.langueLocalePrincipale ?? dash}</Descriptions.Item>
            </Descriptions>
            {bg.competencesInformatiques?.length > 0 && (
              <>
                <Divider style={{ margin: '10px 0' }} />
                <div style={{ fontSize: 12, color: '#6b7280', fontWeight: 500, marginBottom: 8 }}>
                  Compétences informatiques
                </div>
                <Space size={4} wrap>
                  {(bg.competencesInformatiques as string[]).map((c: string) => (
                    <Tag key={c} color="blue" style={{ fontSize: 11 }}>{c}</Tag>
                  ))}
                </Space>
              </>
            )}
          </Section>

        </Col>

        {/* ── Colonne latérale ──────────────────────────────────── */}
        <Col xs={24} lg={8}>

          <Section title="4. Statut fonctionnel">
            <Descriptions column={1} size="small"
              labelStyle={{ color: '#6b7280', fontWeight: 500, fontSize: 12 }}
              contentStyle={{ fontSize: 13 }}
            >
              <Descriptions.Item label="Statut">
                <Tag color={STATUT_COLORS[a.statutFonctionnel] ?? 'default'}>{a.statutFonctionnel}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Date d'effet">{fmt(a.dateEffetStatut)}</Descriptions.Item>
            </Descriptions>
          </Section>

          <Section title="5. FOSA de rattachement">
            <Descriptions column={1} size="small"
              labelStyle={{ color: '#6b7280', fontWeight: 500, fontSize: 12 }}
              contentStyle={{ fontSize: 13 }}
            >
              {fosa ? (
                <>
                  <Descriptions.Item label="Nom">{fosa.nom ?? dash}</Descriptions.Item>
                  <Descriptions.Item label="Code MFL">{fosa.codeMfl ?? dash}</Descriptions.Item>
                  <Descriptions.Item label="Niveau">{fosa.niveau ?? dash}</Descriptions.Item>
                  <Descriptions.Item label="Statut">{fosa.statut ?? dash}</Descriptions.Item>
                </>
              ) : (
                <Descriptions.Item label="FOSA">
                  <Text type="secondary" style={{ fontSize: 12 }}>Non renseignée</Text>
                </Descriptions.Item>
              )}
            </Descriptions>
          </Section>

          <Section title="6. Méta-données">
            <Descriptions column={1} size="small"
              labelStyle={{ color: '#6b7280', fontWeight: 500, fontSize: 12 }}
              contentStyle={{ fontSize: 13 }}
            >
              <Descriptions.Item label="Créé le">
                {a.createdAt ? dayjs(a.createdAt).format('DD/MM/YYYY HH:mm') : dash}
              </Descriptions.Item>
              <Descriptions.Item label="Modifié le">
                {a.updatedAt ? dayjs(a.updatedAt).format('DD/MM/YYYY HH:mm') : dash}
              </Descriptions.Item>
              <Descriptions.Item label="Fiche">
                {a.valide
                  ? <Tag color="green">✓ Validée</Tag>
                  : <Tag color="default">Brouillon</Tag>
                }
              </Descriptions.Item>
            </Descriptions>
          </Section>

        </Col>
      </Row>
    </div>
  );
}

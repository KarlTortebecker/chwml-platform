import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Descriptions, Tag, Button, Typography, Card, Row, Col, Skeleton, Divider, Space,
} from 'antd';
import { ArrowLeftOutlined, EditOutlined } from '@ant-design/icons';
import { useAgentsStore } from '../store/agents.store';
import { useAuthStore } from '../store/auth.store';
import dayjs from 'dayjs';

const { Title, Text } = Typography;

export function AgentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { selected, fetchOne } = useAgentsStore();
  const { hasRole } = useAuthStore();
  const canEdit = hasRole('ADMIN') || hasRole('AGENT_SAISIE');

  useEffect(() => { if (id) fetchOne(id); }, [id]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const a = selected as any;

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <Card
      title={<span style={{ fontWeight: 600, color: '#0d4f3c' }}>{title}</span>}
      style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginBottom: 16 }}
    >
      {children}
    </Card>
  );

  if (!a) return (
    <div style={{ paddingBottom: 40 }}>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/agents')} style={{ marginBottom: 20 }}>
        Retour
      </Button>
      <Skeleton active />
    </div>
  );

  return (
    <div style={{ paddingBottom: 40 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/agents')} />
          <div>
            <Title level={3} style={{ margin: 0 }}>{a.nomComplet ?? a.prenom}</Title>
            <Space>
              {a.codeAscp && (
                <Text code style={{ fontSize: 13 }}>{a.codeAscp as string}</Text>
              )}
              <Tag color={a.statutFonctionnel === 'ACTIF' ? 'green' : a.statutFonctionnel === 'DECEDE' ? 'red' : 'orange'}>
                {a.statutFonctionnel as string}
              </Tag>
              <Tag color={a.valide ? 'green' : 'default'}>
                {a.valide ? '✓ Validée' : 'Brouillon'}
              </Tag>
            </Space>
          </div>
        </div>
        {canEdit && (
          <Button
            type="primary" icon={<EditOutlined />}
            onClick={() => navigate(`/agents/${a.id}/edit`)}
            style={{ background: '#0d4f3c', borderColor: '#0d4f3c', borderRadius: 8 }}
          >
            Modifier
          </Button>
        )}
      </div>

      <Row gutter={16}>
        <Col xs={24} lg={16}>
          <Section title="1. Identification">
            <Descriptions column={2} size="small" labelStyle={{ color: '#6b7280', fontWeight: 500 }}>
              <Descriptions.Item label="Nom">{a.nom}</Descriptions.Item>
              <Descriptions.Item label="Prénom">{a.prenom}</Descriptions.Item>
              <Descriptions.Item label="Sexe">{a.sexe ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Date de naissance">
                {a.dateNaissance ? dayjs(a.dateNaissance).format('DD/MM/YYYY') : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Lieu de naissance">{a.lieuNaissance ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Statut de vie">{a.statutVie ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Pièce d'identité">
                {a.typePieceIdentite ? `${a.typePieceIdentite} — ${a.numeroPieceIdentite ?? ''}` : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Téléphone">{a.telephone ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Tél. alternatif">{a.telephoneAlternatif ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Email">{a.email ?? '—'}</Descriptions.Item>
            </Descriptions>
          </Section>

          <Section title="2. Localisation géographique">
            <Descriptions column={2} size="small" labelStyle={{ color: '#6b7280', fontWeight: 500 }}>
              <Descriptions.Item label="Région">{a.region ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Département">{a.departement ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Arrondissement">{a.arrondissement ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Aire de service">{(a.aireDeService as string) ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Zone de responsabilité" span={2}>{a.zoneDeResponsabilite ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Localité de résidence" span={2}>{a.localiteResidence ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="GPS">
                {a.latitude && a.longitude ? `${a.latitude}, ${a.longitude}` : '—'}
              </Descriptions.Item>
            </Descriptions>
          </Section>

          <Section title="3. Formation & qualification">
            <Descriptions column={2} size="small" labelStyle={{ color: '#6b7280', fontWeight: 500 }}>
              <Descriptions.Item label="Niveau d'étude">{a.niveauEtude ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Spécialité">{a.specialiteFormation ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Formation initiale">
                {a.dateFormationInitiale ? dayjs(a.dateFormationInitiale).format('DD/MM/YYYY') : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Structure de formation">{a.structureFormation ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Dernier recyclage">
                {a.dateDerniereFormation ? dayjs(a.dateDerniereFormation).format('DD/MM/YYYY') : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Thème recyclage">{a.themeDerniereFormation ?? '—'}</Descriptions.Item>
            </Descriptions>
            <Divider style={{ margin: '12px 0' }} />
            <Row gutter={8}>
              {[
                { key: 'formeEnSMNT', label: 'SMNT' },
                { key: 'formeEnNutrition', label: 'Nutrition' },
                { key: 'formeEnPaludisme', label: 'Paludisme' },
                { key: 'formeEnVIH', label: 'VIH/SIDA' },
                { key: 'formeEnPF', label: 'Planif. Familiale' },
                { key: 'formeEnHygiene', label: 'Hygiène' },
              ].map((f) => (
                <Col key={f.key}>
                  <Tag color={a[f.key] ? 'green' : 'default'}>{f.label}</Tag>
                </Col>
              ))}
            </Row>
          </Section>
        </Col>

        <Col xs={24} lg={8}>
          <Section title="4. Statut & affiliation">
            <Descriptions column={1} size="small" labelStyle={{ color: '#6b7280', fontWeight: 500 }}>
              <Descriptions.Item label="Statut">
                <Tag color={a.statutFonctionnel === 'ACTIF' ? 'green' : a.statutFonctionnel === 'DECEDE' ? 'red' : 'orange'}>{a.statutFonctionnel as string}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Début de service">
                {a.dateDebutService ? dayjs(a.dateDebutService).format('DD/MM/YYYY') : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="FOSA de rattachement">{a.structureRattachement ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Code DHIS2 FOSA">{a.codeStructureRattachement ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Superviseur">
                {a.superviseurNom ? `${a.superviseurNom} — ${a.superviseurTelephone ?? ''}` : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Salarié">
                <Tag color={a.salarie ? 'blue' : 'default'}>{a.salarie ? 'Oui' : 'Non'}</Tag>
              </Descriptions.Item>
              {a.salarie && (
                <Descriptions.Item label="Montant mensuel">{a.montantMensuel ?? '—'}</Descriptions.Item>
              )}
              <Descriptions.Item label="Source financement">{a.sourcefinancement ?? '—'}</Descriptions.Item>
            </Descriptions>
          </Section>

          <Section title="5. Outils & performance">
            <Descriptions column={1} size="small" labelStyle={{ color: '#6b7280', fontWeight: 500 }}>
              <Descriptions.Item label="Smartphone">
                <Tag color={a.possedeSmartphone ? 'blue' : 'default'}>{a.possedeSmartphone ? 'Oui' : 'Non'}</Tag>
              </Descriptions.Item>
              {a.possedeSmartphone && (
                <Descriptions.Item label="Application">{a.applicationMobile ?? '—'}</Descriptions.Item>
              )}
              <Descriptions.Item label="Kit ASCp">
                <Tag color={a.possedeKitASBC ? 'blue' : 'default'}>{a.possedeKitASBC ? 'Oui' : 'Non'}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Ménages enregistrés">{a.nombreMenagesEnregistres ?? 0}</Descriptions.Item>
              <Descriptions.Item label="Visites à domicile">{a.nombreVisitesDomicile ?? 0}</Descriptions.Item>
              <Descriptions.Item label="Références FOSA">{a.nombreReferencesFaites ?? 0}</Descriptions.Item>
              <Descriptions.Item label="Séances CSC/CCC">{a.nombreSedancesCSC ?? 0}</Descriptions.Item>
            </Descriptions>
          </Section>

          <Section title="6. Interopérabilité">
            <Descriptions column={1} size="small" labelStyle={{ color: '#6b7280', fontWeight: 500 }}>
              <Descriptions.Item label="UID DHIS2">{a.dhis2Uid ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="ID openIMIS">{a.openImisId ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="ID ISS FOSA">{a.issFosaid ?? '—'}</Descriptions.Item>
            </Descriptions>
          </Section>
        </Col>
      </Row>
    </div>
  );
}

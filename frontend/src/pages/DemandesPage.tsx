import { useCallback, useEffect, useState } from 'react';
import {
  Button, Card, Drawer, Descriptions, Form, Grid, Input, Select, Space,
  Table, Tag, Typography, message, Empty,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckOutlined, CloseOutlined, EditOutlined, EyeOutlined, ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth.store';
import { DiffAvantApres, libelleChamp } from '../components/DiffAvantApres';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;
const { TextArea } = Input;

type StatutDemande = 'SOUMISE' | 'EN_REVUE' | 'ACCEPTEE' | 'REFUSEE';
type EntiteCible = 'ASCP' | 'LOCALITE' | 'STRUCTURE_SANITAIRE';

interface UtilisateurBref {
  id: string;
  email: string;
  nom: string;
  prenom: string;
}

interface Demande {
  id: string;
  entiteType: EntiteCible;
  entiteId: string;
  attribut: string;
  ancienneValeur: string | null;
  nouvelleValeur: string;
  motif: string | null;
  statut: StatutDemande;
  dateValiditeTemporelle: string | null;
  commentaireExamen: string | null;
  soumisPar: UtilisateurBref | null;
  examinePar: UtilisateurBref | null;
  createdAt: string;
  updatedAt: string;
}

const STATUTS: { value: StatutDemande; label: string; couleur: string }[] = [
  { value: 'SOUMISE', label: 'Soumise', couleur: 'gold' },
  { value: 'EN_REVUE', label: 'En revue', couleur: 'blue' },
  { value: 'ACCEPTEE', label: 'Acceptée', couleur: 'green' },
  { value: 'REFUSEE', label: 'Refusée', couleur: 'red' },
];

const LIBELLE_ENTITE: Record<EntiteCible, string> = {
  ASCP: 'Fiche ASCp',
  LOCALITE: 'Localité',
  STRUCTURE_SANITAIRE: 'Structure sanitaire',
};

const statutMeta = (statut: StatutDemande) =>
  STATUTS.find((s) => s.value === statut) ?? STATUTS[0];

const nomComplet = (u: UtilisateurBref | null) =>
  u ? `${u.prenom ?? ''} ${u.nom ?? ''}`.trim() || u.email : '—';

/**
 * Suivi et examen des demandes de modification (§10 — Workflow). Deux
 * exigences obligatoires du cahier des charges se rejoignent ici : « consulter
 * et suivre les demandes soumises (y compris le filtrage et la recherche) » et
 * « examiner, accepter ou refuser les demandes, jusqu'au niveau des
 * attributs ». Une demande porte donc toujours sur un attribut unique.
 */
export function DemandesPage() {
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = useAuthStore();

  const peutExaminer = hasPermission('DEMANDE_REVIEW');
  const peutModifier = hasPermission('DEMANDE_UPDATE');

  const [demandes, setDemandes] = useState<Demande[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [isLoading, setIsLoading] = useState(false);

  const [statut, setStatut] = useState<StatutDemande | undefined>('SOUMISE');
  const [entiteType, setEntiteType] = useState<EntiteCible | undefined>();
  const [search, setSearch] = useState('');

  const [selection, setSelection] = useState<Demande | null>(null);
  const [modeEdition, setModeEdition] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [formExamen] = Form.useForm();
  const [formEdition] = Form.useForm();

  const charger = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data } = await api.get('/gouvernance/demandes', {
        params: {
          statut,
          entiteType,
          search: search || undefined,
          page,
          limit,
        },
      });
      setDemandes(data.data);
      setTotal(data.total);
    } catch {
      message.error('Impossible de charger les demandes de modification');
      setDemandes([]);
      setTotal(0);
    } finally {
      setIsLoading(false);
    }
  }, [statut, entiteType, search, page, limit]);

  useEffect(() => {
    charger();
  }, [charger]);

  const ouvrir = (demande: Demande, edition = false) => {
    setSelection(demande);
    setModeEdition(edition);
    formExamen.resetFields();
    formEdition.setFieldsValue({
      nouvelleValeur: demande.nouvelleValeur,
      motif: demande.motif ?? undefined,
    });
  };

  const fermer = () => {
    setSelection(null);
    setModeEdition(false);
  };

  const examiner = async (action: 'approuver' | 'refuser') => {
    if (!selection) return;
    let commentaire: string | undefined;
    try {
      const vals = await formExamen.validateFields();
      commentaire = vals.commentaire;
    } catch {
      return; // Ant Design affiche l'erreur du champ
    }

    // Le backend impose un motif au refus (RefuserDemandeDto) : on le contrôle
    // avant l'appel pour éviter un 400 illisible côté utilisateur.
    if (action === 'refuser' && !commentaire?.trim()) {
      formExamen.setFields([
        {
          name: 'commentaire',
          errors: ['Un refus doit être motivé — le demandeur en a besoin'],
        },
      ]);
      return;
    }

    setEnCours(true);
    try {
      await api.patch(`/gouvernance/demandes/${selection.id}/${action}`, {
        commentaire,
      });
      message.success(
        action === 'approuver'
          ? 'Demande approuvée — la valeur a été appliquée à la fiche'
          : 'Demande refusée, le motif est restitué au demandeur',
      );
      fermer();
      charger();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      message.error(msg ?? "Échec de l'examen de la demande");
    } finally {
      setEnCours(false);
    }
  };

  const enregistrerEdition = async () => {
    if (!selection) return;
    setEnCours(true);
    try {
      const vals = await formEdition.validateFields();
      await api.patch(`/gouvernance/demandes/${selection.id}`, vals);
      message.success('Demande mise à jour');
      fermer();
      charger();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      if (msg) message.error(msg);
    } finally {
      setEnCours(false);
    }
  };

  const colonnes: ColumnsType<Demande> = [
    {
      title: 'Attribut visé',
      dataIndex: 'attribut',
      render: (attribut: string, d) => (
        <div>
          <Text strong style={{ fontSize: 13 }}>{libelleChamp(attribut)}</Text>
          <div style={{ fontSize: 12, color: '#6b7280' }}>
            {LIBELLE_ENTITE[d.entiteType]}
          </div>
        </div>
      ),
    },
    {
      title: 'Valeur demandée',
      dataIndex: 'nouvelleValeur',
      responsive: ['md'],
      render: (valeur: string, d) => (
        <div style={{ fontSize: 13 }}>
          <Text delete type="secondary">{d.ancienneValeur ?? '—'}</Text>
          {' → '}
          <Text style={{ color: '#065f46' }}>{valeur}</Text>
        </div>
      ),
    },
    {
      title: 'Statut',
      dataIndex: 'statut',
      width: 120,
      render: (statut: StatutDemande) => {
        const meta = statutMeta(statut);
        return <Tag color={meta.couleur}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Soumise par',
      dataIndex: 'soumisPar',
      responsive: ['lg'],
      render: (u: UtilisateurBref | null, d) => (
        <div style={{ fontSize: 13 }}>
          {nomComplet(u)}
          <div style={{ fontSize: 12, color: '#6b7280' }}>
            {dayjs(d.createdAt).format('DD/MM/YYYY HH:mm')}
          </div>
        </div>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      align: 'right',
      render: (_, d) => (
        <Space size={4}>
          <Button
            type="text"
            icon={<EyeOutlined />}
            onClick={() => ouvrir(d)}
            title="Examiner"
          />
          {peutModifier && d.statut === 'SOUMISE' && (
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => ouvrir(d, true)}
              title="Modifier la demande"
            />
          )}
        </Space>
      ),
    },
  ];

  const examinable = selection?.statut === 'SOUMISE' || selection?.statut === 'EN_REVUE';

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{ marginBottom: 20 }}>
        <Title level={3} style={{ margin: 0, fontSize: isMobile ? 20 : 24 }}>
          Demandes de modification
        </Title>
        <Text type="secondary" style={{ fontSize: 13 }}>
          Cahier des charges §10 — toute modification d'une fiche déjà validée
          passe par une demande examinée au niveau de l'attribut
        </Text>
      </div>

      <Card
        style={{ borderRadius: 12, border: '1px solid #f3f4f6' }}
        styles={{ body: { padding: isMobile ? 16 : 24 } }}
      >
        <Space wrap style={{ marginBottom: 16, width: '100%' }}>
          <Input.Search
            placeholder="Rechercher (attribut, motif, valeur)"
            allowClear
            style={{ width: isMobile ? '100%' : 280 }}
            onSearch={(v) => { setSearch(v); setPage(1); }}
          />
          <Select
            placeholder="Statut"
            allowClear
            style={{ width: 160 }}
            value={statut}
            onChange={(v) => { setStatut(v); setPage(1); }}
            options={STATUTS.map((s) => ({ value: s.value, label: s.label }))}
          />
          <Select
            placeholder="Type d'entité"
            allowClear
            style={{ width: 190 }}
            value={entiteType}
            onChange={(v) => { setEntiteType(v); setPage(1); }}
            options={(Object.keys(LIBELLE_ENTITE) as EntiteCible[]).map((k) => ({
              value: k,
              label: LIBELLE_ENTITE[k],
            }))}
          />
          <Button icon={<ReloadOutlined />} onClick={charger}>
            Actualiser
          </Button>
        </Space>

        <Table<Demande>
          dataSource={demandes}
          columns={colonnes}
          rowKey="id"
          loading={isLoading}
          size="middle"
          scroll={{ x: 'max-content' }}
          locale={{
            emptyText: (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="Aucune demande pour ces critères"
              />
            ),
          }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50', '100'],
            showTotal: (t, [d, f]) => `${d}–${f} sur ${t}`,
            onChange: (p, l) => { setPage(p); setLimit(l); },
          }}
        />
      </Card>

      <Drawer
        title="Examen de la demande"
        open={Boolean(selection)}
        onClose={fermer}
        width={isMobile ? '100%' : 560}
      >
        {selection && (
          <>
            <Descriptions column={1} size="small" bordered style={{ marginBottom: 20 }}>
              <Descriptions.Item label="Entité">
                {LIBELLE_ENTITE[selection.entiteType]}
              </Descriptions.Item>
              <Descriptions.Item label="Attribut">
                {libelleChamp(selection.attribut)}
              </Descriptions.Item>
              <Descriptions.Item label="Statut">
                <Tag color={statutMeta(selection.statut).couleur}>
                  {statutMeta(selection.statut).label}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Motif invoqué">
                {selection.motif || <Text type="secondary">—</Text>}
              </Descriptions.Item>
              <Descriptions.Item label="Validité temporelle">
                {selection.dateValiditeTemporelle
                  ? dayjs(selection.dateValiditeTemporelle).format('DD/MM/YYYY')
                  : <Text type="secondary">non précisée</Text>}
              </Descriptions.Item>
              <Descriptions.Item label="Soumise par">
                {nomComplet(selection.soumisPar)} —{' '}
                {dayjs(selection.createdAt).format('DD/MM/YYYY HH:mm')}
              </Descriptions.Item>
              {selection.examinePar && (
                <Descriptions.Item label="Examinée par">
                  {nomComplet(selection.examinePar)}
                </Descriptions.Item>
              )}
              {selection.commentaireExamen && (
                <Descriptions.Item label="Commentaire d'examen">
                  {selection.commentaireExamen}
                </Descriptions.Item>
              )}
            </Descriptions>

            <Text strong style={{ fontSize: 13 }}>Modification demandée</Text>
            <div style={{ marginTop: 8, marginBottom: 24 }}>
              <DiffAvantApres
                avant={{ [selection.attribut]: selection.ancienneValeur }}
                apres={{ [selection.attribut]: selection.nouvelleValeur }}
                champs={[selection.attribut]}
              />
            </div>

            {modeEdition ? (
              <Form form={formEdition} layout="vertical">
                <Form.Item
                  name="nouvelleValeur"
                  label="Valeur demandée"
                  rules={[{ required: true, message: 'La valeur est requise' }]}
                >
                  <Input size="large" />
                </Form.Item>
                <Form.Item name="motif" label="Motif de la demande">
                  <TextArea rows={3} />
                </Form.Item>
                <Space>
                  <Button type="primary" loading={enCours} onClick={enregistrerEdition}>
                    Enregistrer
                  </Button>
                  <Button onClick={() => setModeEdition(false)}>Annuler</Button>
                </Space>
                <div style={{ marginTop: 12 }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Une demande n'est modifiable que tant qu'elle n'a pas été examinée.
                  </Text>
                </div>
              </Form>
            ) : peutExaminer && examinable ? (
              <Form form={formExamen} layout="vertical">
                <Form.Item
                  name="commentaire"
                  label="Commentaire (obligatoire en cas de refus)"
                  rules={[{ min: 3, message: 'Au moins 3 caractères' }]}
                >
                  <TextArea rows={3} placeholder="Motif restitué au demandeur" />
                </Form.Item>
                <Space>
                  <Button
                    type="primary"
                    icon={<CheckOutlined />}
                    loading={enCours}
                    onClick={() => examiner('approuver')}
                  >
                    Approuver
                  </Button>
                  <Button
                    danger
                    icon={<CloseOutlined />}
                    loading={enCours}
                    onClick={() => examiner('refuser')}
                  >
                    Refuser
                  </Button>
                </Space>
              </Form>
            ) : (
              <Text type="secondary" style={{ fontSize: 13 }}>
                {examinable
                  ? "Vous n'avez pas le droit d'examiner les demandes de modification."
                  : 'Cette demande a déjà été examinée.'}
              </Text>
            )}
          </>
        )}
      </Drawer>
    </div>
  );
}

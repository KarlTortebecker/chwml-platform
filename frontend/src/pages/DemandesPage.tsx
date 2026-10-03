import { useCallback, useEffect, useState } from 'react';
import {
  Button, Card, Drawer, Descriptions, Form, Grid, Input, Select, Space,
  Table, Tag, Typography, message, Empty,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  CheckOutlined, CloseOutlined, EditOutlined, EyeOutlined, ReloadOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth.store';
import { DiffAvantApres, libelleChamp } from '../components/DiffAvantApres';
import { BRAND } from '../theme/brand';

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

const COULEURS_STATUT: Record<StatutDemande, string> = {
  SOUMISE: 'gold',
  EN_REVUE: 'blue',
  ACCEPTEE: 'green',
  REFUSEE: 'red',
};

const ORDRE_STATUTS: StatutDemande[] = ['SOUMISE', 'EN_REVUE', 'ACCEPTEE', 'REFUSEE'];
const ORDRE_ENTITES: EntiteCible[] = ['ASCP', 'LOCALITE', 'STRUCTURE_SANITAIRE'];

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
  const { t } = useTranslation('demandes');
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = useAuthStore();

  const STATUTS = ORDRE_STATUTS.map((value) => ({
    value,
    label: t(`status.${value}`),
    couleur: COULEURS_STATUT[value],
  }));
  const LIBELLE_ENTITE = Object.fromEntries(
    ORDRE_ENTITES.map((value) => [value, t(`entity.${value}`)]),
  ) as Record<EntiteCible, string>;
  const statutMeta = (statut: StatutDemande) =>
    STATUTS.find((s) => s.value === statut) ?? STATUTS[0];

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
      message.error(t('errors.load'));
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
          errors: [t('errors.rejectReasonRequired')],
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
          ? t('messages.approved')
          : t('messages.rejected'),
      );
      fermer();
      charger();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      message.error(msg ?? t('errors.reviewFailed'));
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
      message.success(t('messages.updated'));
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
      title: t('table.attribute'),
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
      title: t('table.requestedValue'),
      dataIndex: 'nouvelleValeur',
      responsive: ['md'],
      render: (valeur: string, d) => (
        <div style={{ fontSize: 13 }}>
          <Text delete type="secondary">{d.ancienneValeur ?? '—'}</Text>
          {' → '}
          <Text style={{ color: BRAND.vertFonce }}>{valeur}</Text>
        </div>
      ),
    },
    {
      title: t('table.status'),
      dataIndex: 'statut',
      width: 120,
      render: (statut: StatutDemande) => {
        const meta = statutMeta(statut);
        return <Tag color={meta.couleur}>{meta.label}</Tag>;
      },
    },
    {
      title: t('table.submittedBy'),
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
      title: t('table.actions'),
      key: 'actions',
      width: 120,
      align: 'right',
      render: (_, d) => (
        <Space size={4}>
          <Button
            type="text"
            icon={<EyeOutlined />}
            onClick={() => ouvrir(d)}
            title={t('actions.review')}
          />
          {peutModifier && d.statut === 'SOUMISE' && (
            <Button
              type="text"
              icon={<EditOutlined />}
              onClick={() => ouvrir(d, true)}
              title={t('actions.editRequest')}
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
          {t('title')}
        </Title>
        <Text type="secondary" style={{ fontSize: 13 }}>
          {t('subtitle')}
        </Text>
      </div>

      <Card
        style={{ borderRadius: 12, border: '1px solid #f3f4f6' }}
        styles={{ body: { padding: isMobile ? 16 : 24 } }}
      >
        <Space wrap style={{ marginBottom: 16, width: '100%' }}>
          <Input.Search
            placeholder={t('filters.searchPlaceholder')}
            allowClear
            style={{ width: isMobile ? '100%' : 280 }}
            onSearch={(v) => { setSearch(v); setPage(1); }}
          />
          <Select
            placeholder={t('filters.status')}
            allowClear
            style={{ width: 160 }}
            value={statut}
            onChange={(v) => { setStatut(v); setPage(1); }}
            options={STATUTS.map((s) => ({ value: s.value, label: s.label }))}
          />
          <Select
            placeholder={t('filters.entityType')}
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
            {t('common:actions.refresh')}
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
                description={t('empty')}
              />
            ),
          }}
          pagination={{
            current: page,
            pageSize: limit,
            total,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50', '100'],
            showTotal: (tot, [d, f]) => t('common:table.total', { from: d, to: f, total: tot }),
            onChange: (p, l) => { setPage(p); setLimit(l); },
          }}
        />
      </Card>

      <Drawer
        title={t('drawer.title')}
        open={Boolean(selection)}
        onClose={fermer}
        width={isMobile ? '100%' : 560}
      >
        {selection && (
          <>
            <Descriptions column={1} size="small" bordered style={{ marginBottom: 20 }}>
              <Descriptions.Item label={t('drawer.entity')}>
                {LIBELLE_ENTITE[selection.entiteType]}
              </Descriptions.Item>
              <Descriptions.Item label={t('drawer.attribute')}>
                {libelleChamp(selection.attribut)}
              </Descriptions.Item>
              <Descriptions.Item label={t('drawer.status')}>
                <Tag color={statutMeta(selection.statut).couleur}>
                  {statutMeta(selection.statut).label}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('drawer.reason')}>
                {selection.motif || <Text type="secondary">—</Text>}
              </Descriptions.Item>
              <Descriptions.Item label={t('drawer.temporalValidity')}>
                {selection.dateValiditeTemporelle
                  ? dayjs(selection.dateValiditeTemporelle).format('DD/MM/YYYY')
                  : <Text type="secondary">{t('drawer.temporalValidityUnspecified')}</Text>}
              </Descriptions.Item>
              <Descriptions.Item label={t('drawer.submittedBy')}>
                {nomComplet(selection.soumisPar)} —{' '}
                {dayjs(selection.createdAt).format('DD/MM/YYYY HH:mm')}
              </Descriptions.Item>
              {selection.examinePar && (
                <Descriptions.Item label={t('drawer.reviewedBy')}>
                  {nomComplet(selection.examinePar)}
                </Descriptions.Item>
              )}
              {selection.commentaireExamen && (
                <Descriptions.Item label={t('drawer.reviewComment')}>
                  {selection.commentaireExamen}
                </Descriptions.Item>
              )}
            </Descriptions>

            <Text strong style={{ fontSize: 13 }}>{t('drawer.requestedChange')}</Text>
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
                  label={t('form.requestedValue')}
                  rules={[{ required: true, message: t('form.requestedValueRequired') }]}
                >
                  <Input size="large" />
                </Form.Item>
                <Form.Item name="motif" label={t('form.reason')}>
                  <TextArea rows={3} />
                </Form.Item>
                <Space>
                  <Button type="primary" loading={enCours} onClick={enregistrerEdition}>
                    {t('common:actions.save')}
                  </Button>
                  <Button onClick={() => setModeEdition(false)}>{t('common:actions.cancel')}</Button>
                </Space>
                <div style={{ marginTop: 12 }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {t('form.editableNotice')}
                  </Text>
                </div>
              </Form>
            ) : peutExaminer && examinable ? (
              <Form form={formExamen} layout="vertical">
                <Form.Item
                  name="commentaire"
                  label={t('form.reviewComment')}
                  rules={[{ min: 3, message: t('form.reviewCommentMin') }]}
                >
                  <TextArea rows={3} placeholder={t('form.reviewCommentPlaceholder')} />
                </Form.Item>
                <Space>
                  <Button
                    type="primary"
                    icon={<CheckOutlined />}
                    loading={enCours}
                    onClick={() => examiner('approuver')}
                  >
                    {t('common:actions.approve')}
                  </Button>
                  <Button
                    danger
                    icon={<CloseOutlined />}
                    loading={enCours}
                    onClick={() => examiner('refuser')}
                  >
                    {t('common:actions.reject')}
                  </Button>
                </Space>
              </Form>
            ) : (
              <Text type="secondary" style={{ fontSize: 13 }}>
                {examinable
                  ? t('permissions.cannotReview')
                  : t('permissions.alreadyReviewed')}
              </Text>
            )}
          </>
        )}
      </Drawer>
    </div>
  );
}

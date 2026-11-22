import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Breadcrumb,
  Button,
  Card,
  DatePicker,
  Drawer,
  Form,
  Grid,
  Input,
  List,
  Modal,
  Popconfirm,
  Radio,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { UploadProps } from 'antd';
import {
  ApartmentOutlined,
  ArrowRightOutlined,
  EditOutlined,
  HomeOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  StopOutlined,
  UndoOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth.store';
import { BRAND } from '../theme/brand';
import {
  NIVEAUX_LOCALITE,
  ENFANTS_DU_NIVEAU,
  useGeoStore,
  type Localite,
  type PageLocalites,
  type TypeLocalite,
} from '../store/geo.store';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

const COULEUR_NIVEAU: Record<TypeLocalite, string> = {
  REGION: 'blue',
  DEPARTEMENT: 'blue',
  DISTRICT: 'blue',
  ARRONDISSEMENT: 'geekblue',
  COMMUNE: 'purple',
  AIRE_DE_SANTE: 'green',
  QUARTIER: 'gold',
};

interface RejetImport {
  ligne: number;
  motif: string;
}
interface RapportImport {
  crees: number;
  misAJour: number;
  ignores: number;
  rejets: RejetImport[];
}

type ValeursFormulaire = {
  nom: string;
  type: TypeLocalite;
  codeSource?: string;
  validiteDebut?: ReturnType<typeof dayjs> | null;
};

function messageErreur(err: unknown, defaut: string): string {
  const data = (err as { response?: { data?: { message?: string | string[] } } })?.response
    ?.data?.message;
  if (Array.isArray(data)) return data.join(' · ');
  return data ?? defaut;
}

const estActive = (l: Localite) =>
  !l.validiteFin || dayjs(l.validiteFin).isAfter(dayjs().subtract(1, 'day'));

/**
 * Référentiel géographique (§10 « Localités & géographie » : ajouter, modifier,
 * désactiver ; « Importation » : import CSV avec type d'importation).
 *
 * La navigation se fait niveau par niveau (région → département → …) plutôt
 * qu'avec un arbre entièrement déplié : la hiérarchie nationale compte à terme
 * plusieurs dizaines de milliers de nœuds.
 */
export function LocalitesAdminPage() {
  const { t } = useTranslation('localites');
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { hasPermission } = useAuthStore();
  const peutEcrire = hasPermission('REFERENTIEL_MANAGE');
  const viderCacheGeo = useGeoStore((s) => s.viderCache);

  // Fil d'ariane des ancêtres traversés ; vide = niveau REGION.
  const [chemin, setChemin] = useState<Localite[]>([]);
  const [lignes, setLignes] = useState<Localite[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [chargement, setChargement] = useState(false);
  const [recherche, setRecherche] = useState('');
  const [rechercheActive, setRechercheActive] = useState('');
  const [inclureInactives, setInclureInactives] = useState(false);

  const parent = chemin.length > 0 ? chemin[chemin.length - 1] : null;

  /**
   * Niveaux créables ici, déduits du type du parent et non de la profondeur
   * dans l'arbre : les deux branches (administrative et sanitaire) n'ont pas
   * la même longueur, si bien qu'un district de santé et un arrondissement
   * se trouvent au même rang sans accepter les mêmes enfants.
   */
  const niveauxCreables: TypeLocalite[] = parent
    ? ENFANTS_DU_NIVEAU[parent.type]
    : ['REGION'];
  const [niveauChoisi, setNiveauChoisi] = useState<TypeLocalite | null>(null);
  const niveauCourant: TypeLocalite =
    niveauChoisi && niveauxCreables.includes(niveauChoisi)
      ? niveauChoisi
      : (niveauxCreables[0] ?? 'QUARTIER');

  // Modal création / édition
  const [modalOuvert, setModalOuvert] = useState(false);
  const [enEdition, setEnEdition] = useState<Localite | null>(null);
  const [modalChargement, setModalChargement] = useState(false);
  const [form] = Form.useForm<ValeursFormulaire>();

  // Drawer import CSV
  const [importOuvert, setImportOuvert] = useState(false);
  const [modeImport, setModeImport] = useState<'CREATION' | 'MISE_A_JOUR' | 'UPSERT'>(
    'UPSERT',
  );
  const [importEnCours, setImportEnCours] = useState(false);
  const [rapport, setRapport] = useState<RapportImport | null>(null);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const { data } = await api.get<PageLocalites>('/geographie/localites', {
        params: {
          // En recherche libre, on interroge tous les niveaux à la fois.
          // Sous un parent, on liste tous ses enfants sans filtrer par type :
          // un département a des arrondissements ET des districts de santé,
          // n'en montrer qu'un des deux masquerait la moitié de l'arbre.
          type: rechercheActive || parent ? undefined : 'REGION',
          parentId: rechercheActive ? undefined : (parent?.id ?? undefined),
          search: rechercheActive || undefined,
          inclureInactives: inclureInactives || undefined,
          page,
          limit,
        },
      });
      setLignes(data.data);
      setTotal(data.total);
    } catch (err) {
      message.error(messageErreur(err, t('errors.load')));
      setLignes([]);
      setTotal(0);
    } finally {
      setChargement(false);
    }
  }, [niveauCourant, parent?.id, rechercheActive, inclureInactives, page, limit]);

  useEffect(() => {
    charger();
  }, [charger]);

  function descendre(localite: Localite) {
    setRecherche('');
    setRechercheActive('');
    setChemin((c) => [...c, localite]);
    setPage(1);
  }

  function remonterA(index: number) {
    setRecherche('');
    setRechercheActive('');
    setChemin((c) => c.slice(0, index));
    setPage(1);
  }

  function lancerRecherche() {
    setRechercheActive(recherche.trim());
    setPage(1);
  }

  // ── Création / édition ────────────────────────────────────────────────────

  function ouvrirCreation() {
    setEnEdition(null);
    form.resetFields();
    form.setFieldsValue({ type: niveauCourant });
    setModalOuvert(true);
  }

  function ouvrirEdition(localite: Localite) {
    setEnEdition(localite);
    form.setFieldsValue({
      nom: localite.nom,
      type: localite.type,
      codeSource: localite.codeSource ?? undefined,
      validiteDebut: localite.validiteDebut ? dayjs(localite.validiteDebut) : null,
    });
    setModalOuvert(true);
  }

  async function soumettre() {
    const valeurs = await form.validateFields();
    setModalChargement(true);
    try {
      const corps = {
        nom: valeurs.nom,
        type: valeurs.type,
        codeSource: valeurs.codeSource || undefined,
        validiteDebut: valeurs.validiteDebut
          ? valeurs.validiteDebut.format('YYYY-MM-DD')
          : undefined,
        // Le parent découle du niveau où l'on se trouve ; à la création d'une
        // région il n'y en a pas.
        ...(enEdition ? {} : { parentId: parent?.id ?? undefined }),
      };
      if (enEdition) {
        await api.patch(`/geographie/localites/${enEdition.id}`, corps);
        message.success(t('messages.updated'));
      } else {
        await api.post('/geographie/localites', corps);
        message.success(t('messages.created'));
      }
      setModalOuvert(false);
      viderCacheGeo();
      charger();
    } catch (err) {
      message.error(messageErreur(err, t('errors.save')));
    } finally {
      setModalChargement(false);
    }
  }

  async function desactiver(localite: Localite) {
    try {
      await api.patch(`/geographie/localites/${localite.id}/desactiver`, {});
      message.success(t('messages.deactivated', { name: localite.nom }));
      viderCacheGeo();
      charger();
    } catch (err) {
      message.error(
        messageErreur(err, t('errors.deactivate')),
      );
    }
  }

  async function reactiver(localite: Localite) {
    try {
      await api.patch(`/geographie/localites/${localite.id}/reactiver`, {});
      message.success(t('messages.reactivated', { name: localite.nom }));
      viderCacheGeo();
      charger();
    } catch (err) {
      message.error(
        messageErreur(err, t('errors.reactivate')),
      );
    }
  }

  // ── Import CSV ────────────────────────────────────────────────────────────

  const proprietesUpload: UploadProps = {
    showUploadList: false,
    accept: '.csv',
    customRequest: async ({ file, onSuccess, onError }) => {
      const formData = new FormData();
      formData.append('fichier', file as Blob);
      setImportEnCours(true);
      setRapport(null);
      try {
        const { data } = await api.post<RapportImport>(
          '/geographie/localites/import-csv',
          formData,
          { params: { mode: modeImport } },
        );
        setRapport(data);
        onSuccess?.(data);
        viderCacheGeo();
        charger();
        message.success(
          t('messages.importDone', {
            crees: data.crees,
            misAJour: data.misAJour,
            rejets: data.rejets.length,
          }),
        );
      } catch (err) {
        onError?.(err as Error);
        message.error(messageErreur(err, t('errors.importFailed')));
      } finally {
        setImportEnCours(false);
      }
    },
  };

  // ── Colonnes ──────────────────────────────────────────────────────────────

  const colonnes: ColumnsType<Localite> = [
    {
      title: t('table.name'),
      dataIndex: 'nom',
      render: (v: string, l) => (
        <Space size={6}>
          <Text strong>{v}</Text>
          {!estActive(l) && <Tag color="red">{t('table.inactiveTag')}</Tag>}
        </Space>
      ),
    },
    {
      title: t('table.level'),
      dataIndex: 'type',
      width: 160,
      render: (v: TypeLocalite) => (
        <Tag color={COULEUR_NIVEAU[v]}>{t(`levels.${v}`, { defaultValue: v })}</Tag>
      ),
    },
    {
      title: t('table.sourceCode'),
      dataIndex: 'codeSource',
      width: 190,
      responsive: ['md'] as ('md')[],
      render: (v: string | null) =>
        v ? <Text code style={{ fontSize: 12 }}>{v}</Text> : <Text type="secondary">—</Text>,
    },
    {
      title: t('table.validity'),
      key: 'validite',
      width: 200,
      responsive: ['lg'] as ('lg')[],
      render: (_: unknown, l) => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {l.validiteDebut ? dayjs(l.validiteDebut).format('DD/MM/YYYY') : '—'}
          {' → '}
          {l.validiteFin ? dayjs(l.validiteFin).format('DD/MM/YYYY') : t('table.inProgress')}
        </Text>
      ),
    },
    {
      title: t('table.actions'),
      key: 'actions',
      width: 280,
      render: (_: unknown, l) => (
        <Space size="small" wrap>
          {/* Décidé ligne par ligne : sous un département cohabitent des
              arrondissements et des districts de santé, et un quartier ne
              se descend pas. */}
          {ENFANTS_DU_NIVEAU[l.type].length > 0 && !rechercheActive && (
            <Button size="small" icon={<ArrowRightOutlined />} onClick={() => descendre(l)}>
              {isMobile ? '' : t('actions.lowerLevel')}
            </Button>
          )}
          {peutEcrire && (
            <Button size="small" icon={<EditOutlined />} onClick={() => ouvrirEdition(l)}>
              {isMobile ? '' : t('common:actions.edit')}
            </Button>
          )}
          {peutEcrire && estActive(l) && (
            <Popconfirm
              title={t('popconfirm.deactivateTitle')}
              description={t('popconfirm.deactivateDescription')}
              okText={t('actions.deactivate')}
              okButtonProps={{ danger: true }}
              cancelText={t('common:actions.cancel')}
              onConfirm={() => desactiver(l)}
            >
              <Button size="small" danger icon={<StopOutlined />}>
                {isMobile ? '' : t('actions.deactivate')}
              </Button>
            </Popconfirm>
          )}
          {peutEcrire && !estActive(l) && (
            <Popconfirm
              title={t('popconfirm.reactivateTitle')}
              description={t('popconfirm.reactivateDescription')}
              okText={t('actions.reactivate')}
              cancelText={t('common:actions.cancel')}
              onConfirm={() => reactiver(l)}
            >
              <Button size="small" icon={<UndoOutlined />}>
                {isMobile ? '' : t('actions.reactivate')}
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const filsAriane = [
    {
      title: (
        <a onClick={() => remonterA(0)}>
          <HomeOutlined /> {t('root')}
        </a>
      ),
    },
    ...chemin.map((l, i) => ({
      title:
        i === chemin.length - 1 ? (
          <span>{l.nom}</span>
        ) : (
          <a onClick={() => remonterA(i + 1)}>{l.nom}</a>
        ),
    })),
  ];

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: isMobile ? 'flex-start' : 'center',
          flexDirection: isMobile ? 'column' : 'row',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div>
          <Title level={4} style={{ margin: 0, color: BRAND.primaireTexte }}>
            <ApartmentOutlined style={{ marginRight: 8 }} />
            {t('title')}
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            {t('subtitle')}
          </Text>
        </div>
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={charger}>
            {isMobile ? '' : t('common:actions.refresh')}
          </Button>
          {peutEcrire && (
            <Button icon={<UploadOutlined />} onClick={() => setImportOuvert(true)}>
              {t('importCsv')}
            </Button>
          )}
          {/* Un département ouvre deux branches : il faut dire laquelle on
              alimente, sinon l'écran choisirait à la place de l'utilisateur. */}
          {peutEcrire && niveauxCreables.length > 1 && (
            <Select
              value={niveauCourant}
              onChange={setNiveauChoisi}
              style={{ minWidth: 190 }}
              options={niveauxCreables.map((n) => ({
                value: n,
                label: t(`levels.${n}`),
              }))}
            />
          )}
          {peutEcrire && niveauxCreables.length > 0 && (
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={ouvrirCreation}
              style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }}
            >
              {t(`addLevel.${niveauCourant}`)}
            </Button>
          )}
        </Space>
      </div>

      <Card
        style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginBottom: 16 }}
        styles={{ body: { padding: isMobile ? 12 : 16 } }}
      >
        <Space direction="vertical" style={{ width: '100%' }} size={12}>
          <Breadcrumb items={filsAriane} />
          <Space wrap style={{ width: '100%' }}>
            <Input
              allowClear
              placeholder={t('search.placeholder')}
              prefix={<SearchOutlined />}
              value={recherche}
              onChange={(e) => {
                setRecherche(e.target.value);
                if (e.target.value === '') {
                  setRechercheActive('');
                  setPage(1);
                }
              }}
              onPressEnter={lancerRecherche}
              style={{ width: isMobile ? '100%' : 360 }}
            />
            <Button onClick={lancerRecherche}>{t('common:actions.search')}</Button>
            <Select
              value={inclureInactives ? 'toutes' : 'actives'}
              onChange={(v) => {
                setInclureInactives(v === 'toutes');
                setPage(1);
              }}
              style={{ width: 220 }}
              options={[
                { value: 'actives', label: t('search.activeOnly') },
                { value: 'toutes', label: t('search.includeInactive') },
              ]}
            />
          </Space>
          {rechercheActive && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {t('search.resultsNotice')}
            </Text>
          )}
        </Space>
      </Card>

      <Table<Localite>
        dataSource={lignes}
        columns={colonnes}
        rowKey="id"
        loading={chargement}
        size="middle"
        scroll={{ x: 'max-content' }}
        pagination={{
          current: page,
          pageSize: limit,
          total,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50', '100'],
          showTotal: (tot, r) => t('common:table.total', { from: r[0], to: r[1], total: tot }),
          onChange: (p, l) => {
            setPage(p);
            setLimit(l);
          },
        }}
      />

      {/* ── Modal création / édition ── */}
      <Modal
        title={
          enEdition
            ? t('modal.editTitle', { name: enEdition.nom })
            : parent
              ? t(`addLevelIn.${niveauCourant}`, { parent: parent.nom })
              : t(`addLevel.${niveauCourant}`)
        }
        open={modalOuvert}
        onCancel={() => setModalOuvert(false)}
        onOk={soumettre}
        okText={enEdition ? t('common:actions.save') : t('modal.create')}
        cancelText={t('common:actions.cancel')}
        confirmLoading={modalChargement}
        okButtonProps={{ style: { background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre } }}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="nom"
            label={t('modal.name')}
            rules={[{ required: true, message: t('modal.nameRequired') }]}
          >
            <Input maxLength={200} placeholder={t('modal.namePlaceholder')} />
          </Form.Item>

          <Form.Item
            name="type"
            label={t('modal.level')}
            rules={[{ required: true, message: t('modal.levelRequired') }]}
            tooltip={t('modal.levelTooltipOffered')}
          >
            <Select
              disabled={!enEdition}
              options={(enEdition ? NIVEAUX_LOCALITE : niveauxCreables).map((n) => ({
                value: n,
                label: t(`levels.${n}`),
              }))}
            />
          </Form.Item>

          <Form.Item
            name="codeSource"
            label={t('modal.sourceCode')}
            tooltip={t('modal.sourceCodeTooltip')}
          >
            <Input maxLength={100} placeholder={t('modal.sourceCodePlaceholder')} style={{ fontFamily: 'monospace' }} />
          </Form.Item>

          <Form.Item name="validiteDebut" label={t('modal.validityStart')}>
            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" placeholder={t('modal.validityStartPlaceholder')} />
          </Form.Item>

          {!enEdition && !parent && (
            <Alert
              type="info"
              showIcon
              message={t('modal.rootAlert')}
            />
          )}
        </Form>
      </Modal>

      {/* ── Drawer import CSV ── */}
      <Drawer
        title={t('import.drawerTitle')}
        open={importOuvert}
        onClose={() => setImportOuvert(false)}
        width={isMobile ? '100%' : 620}
      >
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Alert
            type="info"
            showIcon
            message={t('import.formatAlertTitle')}
            description={
              <div style={{ fontSize: 12 }}>
                {t('import.formatColumnsPrefix')}{' '}
                <Text code>type,nom,codeSource,parentCodeSource,validiteDebut</Text>
                <br />
                {t('import.formatDescriptionBefore')} <Text code>codeSource</Text>{' '}
                {t('import.formatDescriptionAfter')}
              </div>
            }
          />

          <div>
            <Text strong style={{ fontSize: 13 }}>
              {t('import.modeLabel')}
            </Text>
            <div style={{ marginTop: 8 }}>
              <Radio.Group
                value={modeImport}
                onChange={(e) => setModeImport(e.target.value)}
                optionType="button"
                buttonStyle="solid"
              >
                <Radio.Button value="CREATION">{t('import.modeCreation')}</Radio.Button>
                <Radio.Button value="MISE_A_JOUR">{t('import.modeUpdate')}</Radio.Button>
                <Radio.Button value="UPSERT">{t('import.modeUpsert')}</Radio.Button>
              </Radio.Group>
            </div>
          </div>

          <Upload {...proprietesUpload}>
            <Button type="primary" icon={<UploadOutlined />} loading={importEnCours}
              style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }}>
              {t('import.chooseFile')}
            </Button>
          </Upload>

          {rapport && (
            <>
              <Space size={8} wrap>
                <Tag color="green">{t('import.created', { count: rapport.crees })}</Tag>
                <Tag color="blue">{t('import.updated', { count: rapport.misAJour })}</Tag>
                <Tag>{t('import.ignored', { count: rapport.ignores })}</Tag>
                <Tag color={rapport.rejets.length > 0 ? 'red' : 'default'}>
                  {t('import.rejected', { count: rapport.rejets.length })}
                </Tag>
              </Space>

              {rapport.rejets.length > 0 && (
                <List
                  size="small"
                  header={
                    <Text strong style={{ fontSize: 13 }}>
                      {t('import.rejectedRows')}
                    </Text>
                  }
                  bordered
                  dataSource={rapport.rejets}
                  renderItem={(r) => (
                    <List.Item>
                      <Text code style={{ fontSize: 12, marginRight: 8 }}>
                        {t('import.rowLabel', { line: r.ligne })}
                      </Text>
                      <Text style={{ fontSize: 12 }}>{r.motif}</Text>
                    </List.Item>
                  )}
                  style={{ maxHeight: 360, overflow: 'auto' }}
                />
              )}
            </>
          )}
        </Space>
      </Drawer>
    </div>
  );
}

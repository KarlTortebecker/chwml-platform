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
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth.store';
import { BRAND } from '../theme/brand';
import {
  LIBELLE_NIVEAU,
  NIVEAUX_LOCALITE,
  ENFANTS_DU_NIVEAU,
  ARTICLE_NIVEAU,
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
      message.error(messageErreur(err, 'Impossible de charger le référentiel géographique'));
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
        message.success('Localité modifiée');
      } else {
        await api.post('/geographie/localites', corps);
        message.success('Localité créée');
      }
      setModalOuvert(false);
      viderCacheGeo();
      charger();
    } catch (err) {
      message.error(messageErreur(err, 'Enregistrement impossible'));
    } finally {
      setModalChargement(false);
    }
  }

  async function desactiver(localite: Localite) {
    try {
      await api.patch(`/geographie/localites/${localite.id}/desactiver`, {});
      message.success(`« ${localite.nom} » désactivée`);
      viderCacheGeo();
      charger();
    } catch (err) {
      message.error(
        messageErreur(err, 'Désactivation impossible'),
      );
    }
  }

  async function reactiver(localite: Localite) {
    try {
      await api.patch(`/geographie/localites/${localite.id}/reactiver`, {});
      message.success(`« ${localite.nom} » réactivée`);
      viderCacheGeo();
      charger();
    } catch (err) {
      message.error(
        messageErreur(err, 'Réactivation impossible'),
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
          `Import terminé : ${data.crees} créée(s), ${data.misAJour} mise(s) à jour, ${data.rejets.length} rejet(s)`,
        );
      } catch (err) {
        onError?.(err as Error);
        message.error(messageErreur(err, "Échec de l'import CSV"));
      } finally {
        setImportEnCours(false);
      }
    },
  };

  // ── Colonnes ──────────────────────────────────────────────────────────────

  const colonnes: ColumnsType<Localite> = [
    {
      title: 'Nom',
      dataIndex: 'nom',
      render: (v: string, l) => (
        <Space size={6}>
          <Text strong>{v}</Text>
          {!estActive(l) && <Tag color="red">Désactivée</Tag>}
        </Space>
      ),
    },
    {
      title: 'Niveau',
      dataIndex: 'type',
      width: 160,
      render: (v: TypeLocalite) => (
        <Tag color={COULEUR_NIVEAU[v]}>{LIBELLE_NIVEAU[v] ?? v}</Tag>
      ),
    },
    {
      title: 'Code source',
      dataIndex: 'codeSource',
      width: 190,
      responsive: ['md'] as ('md')[],
      render: (v: string | null) =>
        v ? <Text code style={{ fontSize: 12 }}>{v}</Text> : <Text type="secondary">—</Text>,
    },
    {
      title: 'Validité',
      key: 'validite',
      width: 200,
      responsive: ['lg'] as ('lg')[],
      render: (_: unknown, l) => (
        <Text type="secondary" style={{ fontSize: 12 }}>
          {l.validiteDebut ? dayjs(l.validiteDebut).format('DD/MM/YYYY') : '—'}
          {' → '}
          {l.validiteFin ? dayjs(l.validiteFin).format('DD/MM/YYYY') : 'en cours'}
        </Text>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 280,
      render: (_: unknown, l) => (
        <Space size="small" wrap>
          {/* Décidé ligne par ligne : sous un département cohabitent des
              arrondissements et des districts de santé, et un quartier ne
              se descend pas. */}
          {ENFANTS_DU_NIVEAU[l.type].length > 0 && !rechercheActive && (
            <Button size="small" icon={<ArrowRightOutlined />} onClick={() => descendre(l)}>
              {isMobile ? '' : 'Niveau inférieur'}
            </Button>
          )}
          {peutEcrire && (
            <Button size="small" icon={<EditOutlined />} onClick={() => ouvrirEdition(l)}>
              {isMobile ? '' : 'Modifier'}
            </Button>
          )}
          {peutEcrire && estActive(l) && (
            <Popconfirm
              title="Désactiver cette localité ?"
              description="Elle est fermée à la date du jour, sans suppression. Refusé s'il reste des enfants actifs."
              okText="Désactiver"
              okButtonProps={{ danger: true }}
              cancelText="Annuler"
              onConfirm={() => desactiver(l)}
            >
              <Button size="small" danger icon={<StopOutlined />}>
                {isMobile ? '' : 'Désactiver'}
              </Button>
            </Popconfirm>
          )}
          {peutEcrire && !estActive(l) && (
            <Popconfirm
              title="Réactiver cette localité ?"
              description="Sa date de fin de validité est effacée. Refusé si son parent est encore désactivé."
              okText="Réactiver"
              cancelText="Annuler"
              onConfirm={() => reactiver(l)}
            >
              <Button size="small" icon={<UndoOutlined />}>
                {isMobile ? '' : 'Réactiver'}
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
          <HomeOutlined /> Régions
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
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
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
            Référentiel géographique
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Pyramide administrative et sanitaire — cahier des charges §9 section II
          </Text>
        </div>
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={charger}>
            {isMobile ? '' : 'Actualiser'}
          </Button>
          {peutEcrire && (
            <Button icon={<UploadOutlined />} onClick={() => setImportOuvert(true)}>
              Importer un CSV
            </Button>
          )}
          {/* Un département ouvre deux branches : il faut dire laquelle on
              alimente, sinon l'écran choisirait à la place de l'utilisateur. */}
          {peutEcrire && niveauxCreables.length > 1 && (
            <Select
              value={niveauCourant}
              onChange={setNiveauChoisi}
              style={{ minWidth: 190 }}
              options={niveauxCreables.map((t) => ({
                value: t,
                label: LIBELLE_NIVEAU[t],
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
              Ajouter {ARTICLE_NIVEAU[niveauCourant]}{' '}
              {LIBELLE_NIVEAU[niveauCourant].toLowerCase()}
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
              placeholder="Rechercher un nom ou un code source (tous niveaux)"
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
            <Button onClick={lancerRecherche}>Rechercher</Button>
            <Select
              value={inclureInactives ? 'toutes' : 'actives'}
              onChange={(v) => {
                setInclureInactives(v === 'toutes');
                setPage(1);
              }}
              style={{ width: 220 }}
              options={[
                { value: 'actives', label: 'Localités actives seulement' },
                { value: 'toutes', label: 'Inclure les désactivées' },
              ]}
            />
          </Space>
          {rechercheActive && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              Résultats de recherche sur l'ensemble de la hiérarchie — effacez la recherche
              pour revenir à la navigation par niveau.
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
          showTotal: (t, r) => `${r[0]}–${r[1]} sur ${t}`,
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
            ? `Modifier « ${enEdition.nom} »`
            : `Ajouter ${ARTICLE_NIVEAU[niveauCourant]} ${LIBELLE_NIVEAU[
                niveauCourant
              ].toLowerCase()}${parent ? ` dans ${parent.nom}` : ''}`
        }
        open={modalOuvert}
        onCancel={() => setModalOuvert(false)}
        onOk={soumettre}
        okText={enEdition ? 'Enregistrer' : 'Créer'}
        cancelText="Annuler"
        confirmLoading={modalChargement}
        okButtonProps={{ style: { background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre } }}
        destroyOnHidden
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="nom"
            label="Nom"
            rules={[{ required: true, message: 'Le nom est requis' }]}
          >
            <Input maxLength={200} placeholder="Ex : Mfoundi" />
          </Form.Item>

          <Form.Item
            name="type"
            label="Niveau hiérarchique"
            rules={[{ required: true, message: 'Le niveau est requis' }]}
            tooltip="Les niveaux proposés sont ceux que le parent accepte ; le backend rejette toute incohérence hiérarchique."
          >
            <Select
              disabled={!enEdition}
              options={(enEdition ? NIVEAUX_LOCALITE : niveauxCreables).map((t) => ({
                value: t,
                label: LIBELLE_NIVEAU[t],
              }))}
            />
          </Form.Item>

          <Form.Item
            name="codeSource"
            label="Code source (INS / MFL)"
            tooltip="Clé de rapprochement des imports : deux localités ne peuvent pas partager le même code."
          >
            <Input maxLength={100} placeholder="Ex : CM-CE-MFOUNDI" style={{ fontFamily: 'monospace' }} />
          </Form.Item>

          <Form.Item name="validiteDebut" label="Début de validité">
            <DatePicker style={{ width: '100%' }} format="DD/MM/YYYY" placeholder="JJ/MM/AAAA" />
          </Form.Item>

          {!enEdition && !parent && (
            <Alert
              type="info"
              showIcon
              message="Création au niveau racine : cette localité sera enregistrée comme une région, sans parent."
            />
          )}
        </Form>
      </Modal>

      {/* ── Drawer import CSV ── */}
      <Drawer
        title="Importer des localités (CSV)"
        open={importOuvert}
        onClose={() => setImportOuvert(false)}
        width={isMobile ? '100%' : 620}
      >
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Alert
            type="info"
            showIcon
            message="Format attendu"
            description={
              <div style={{ fontSize: 12 }}>
                Colonnes :{' '}
                <Text code>type,nom,codeSource,parentCodeSource,validiteDebut</Text>
                <br />
                Le rapprochement se fait sur <Text code>codeSource</Text> : rejouer le même
                fichier ne crée pas de doublon. Les lignes sont traitées des niveaux
                supérieurs vers les inférieurs, une ligne invalide n'interrompt pas le
                fichier.
              </div>
            }
          />

          <div>
            <Text strong style={{ fontSize: 13 }}>
              Type d'importation
            </Text>
            <div style={{ marginTop: 8 }}>
              <Radio.Group
                value={modeImport}
                onChange={(e) => setModeImport(e.target.value)}
                optionType="button"
                buttonStyle="solid"
              >
                <Radio.Button value="CREATION">Nouvelles seulement</Radio.Button>
                <Radio.Button value="MISE_A_JOUR">Mise à jour seulement</Radio.Button>
                <Radio.Button value="UPSERT">Les deux</Radio.Button>
              </Radio.Group>
            </div>
          </div>

          <Upload {...proprietesUpload}>
            <Button type="primary" icon={<UploadOutlined />} loading={importEnCours}
              style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }}>
              Choisir un fichier CSV
            </Button>
          </Upload>

          {rapport && (
            <>
              <Space size={8} wrap>
                <Tag color="green">{rapport.crees} créée(s)</Tag>
                <Tag color="blue">{rapport.misAJour} mise(s) à jour</Tag>
                <Tag>{rapport.ignores} ignorée(s)</Tag>
                <Tag color={rapport.rejets.length > 0 ? 'red' : 'default'}>
                  {rapport.rejets.length} rejet(s)
                </Tag>
              </Space>

              {rapport.rejets.length > 0 && (
                <List
                  size="small"
                  header={
                    <Text strong style={{ fontSize: 13 }}>
                      Lignes rejetées
                    </Text>
                  }
                  bordered
                  dataSource={rapport.rejets}
                  renderItem={(r) => (
                    <List.Item>
                      <Text code style={{ fontSize: 12, marginRight: 8 }}>
                        ligne {r.ligne}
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

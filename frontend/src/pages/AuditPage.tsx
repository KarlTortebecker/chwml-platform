import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  DatePicker,
  Descriptions,
  Drawer,
  Grid,
  Input,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { FileSearchOutlined, ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { DiffAvantApres } from '../components/DiffAvantApres';
import { BRAND } from '../theme/brand';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;
const { RangePicker } = DatePicker;

interface LigneAudit {
  id: string;
  /** Table d'origine : le journal réunit le RBAC et la gestion des ASCp. */
  source: 'ascp' | 'generique';
  entite: string;
  entiteLibelle: string;
  entiteId: string;
  ascpId: string | null;
  action: string;
  actionLibelle: string;
  /** Désignation métier de l'objet touché, calculée par le backend. */
  cible: string;
  utilisateurId: string | null;
  utilisateur: UtilisateurAudit | null;
  champsModifies: string[];
  horodatage: string;
  avant: Record<string, unknown> | null;
  apres: Record<string, unknown> | null;
}

interface PageAudit {
  data: LigneAudit[];
  /** Traduction des identifiants référencés dans les instantanés. */
  libelles: Record<string, string>;
  total: number;
  page: number;
  limit: number;
  pages: number;
}

interface UtilisateurAudit {
  id: string;
  email: string;
  nom: string | null;
  prenom: string | null;
  nomComplet: string;
}

/**
 * Le journal réunit deux vocabulaires : les opérations SQL du journal
 * générique (RBAC) et les actions métier du journal ASCp. Les libellés sont
 * calculés par le backend ; seules les couleurs restent ici.
 */
const COULEUR_ACTION: Record<string, string> = {
  INSERT: 'green',
  CREATION: 'green',
  UPDATE: 'blue',
  MODIFICATION: 'blue',
  VALIDATION: 'blue',
  REJET: 'red',
  CHANGEMENT_STATUT: 'blue',
  REMOVE: 'red',
  SUPPRESSION_LOGIQUE: 'default',
};

/** Les deux journaux nomment différemment une création. */
const estCreation = (action: string) =>
  action === 'INSERT' || action === 'CREATION';

const CODES_ACTION = [
  'CREATION', 'MODIFICATION', 'VALIDATION', 'REJET', 'CHANGEMENT_STATUT',
  'INSERT', 'UPDATE', 'REMOVE', 'CONNEXION', 'CONNEXION_ECHEC'];

/**
 * Entités tracées, tous journaux confondus : la gestion des ASCp (agrégat et
 * collections liées) et le RBAC.
 */
const CODES_ENTITE = [
  'Ascp', 'CategorieAscp', 'ParcoursFormation', 'ValidationModule', 'Activite',
  'Supervision', 'Contrat', 'DifficulteRencontree', 'ZoneIntervention',
  'DotationRessource', 'BesoinRenforcement',
  'User', 'Role', 'Permission', 'RolePermission', 'UserRoleAssignment', 'Menu',
  'Connexion', 'Localite', 'StructureSanitaire', 'ModuleFormation', 'Ressource',
  'ChampFormulaire', 'ChampBaseConfig', 'ParametreGouvernance', 'AccordPartage',
];

/**
 * Journal d'audit applicatif (§6.5 : « enregistrer toutes les opérations dans
 * un journal d'audit — horodatage, utilisateur, anciennes et nouvelles
 * valeurs »).
 */
export function AuditPage() {
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { t } = useTranslation('audit');

  // Les libellés d'action et d'entité viennent des traductions : le backend
  // renvoie aussi les siens, mais ils sont figés en français côté serveur.
  const ACTIONS = CODES_ACTION.map((value) => ({
    value,
    label: t(`operation.${value}`),
  }));
  const ENTITES = CODES_ENTITE.map((value) => ({
    value,
    label: t(`entities.${value}`),
  }));

  const [lignes, setLignes] = useState<LigneAudit[]>([]);
  const [libelles, setLibelles] = useState<Record<string, string>>({});
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [chargement, setChargement] = useState(false);
  const [detail, setDetail] = useState<LigneAudit | null>(null);

  // Filtres
  const [entite, setEntite] = useState<string | undefined>();
  const [operation, setOperation] = useState<string | undefined>();
  const [utilisateurId, setUtilisateurId] = useState<string | undefined>();
  const [entiteId, setEntiteId] = useState('');
  const [periode, setPeriode] = useState<
    [ReturnType<typeof dayjs> | null, ReturnType<typeof dayjs> | null] | null
  >(null);

  const [utilisateurs, setUtilisateurs] = useState<UtilisateurAudit[]>([]);

  // La liste des comptes n'est lisible qu'avec USER_READ : en cas de refus, on
  // retombe sur la saisie libre d'un identifiant.
  useEffect(() => {
    api
      .get<UtilisateurAudit[]>('/users')
      .then(({ data }) => setUtilisateurs(data))
      .catch(() => setUtilisateurs([]));
  }, []);

  // La liste des utilisateurs ne sert plus qu'au filtre « Auteur » : le nom de
  // l'auteur de chaque ligne est désormais résolu côté backend, dans la même
  // requête que le journal.

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const { data } = await api.get<PageAudit>('/audit', {
        params: {
          entite,
          entiteId: entiteId.trim() || undefined,
          utilisateurId,
          operation,
          dateDebut: periode?.[0] ? periode[0].startOf('day').toISOString() : undefined,
          dateFin: periode?.[1] ? periode[1].endOf('day').toISOString() : undefined,
          page,
          limit,
        },
      });
      setLignes(data.data);
      setLibelles(data.libelles ?? {});
      setTotal(data.total);
    } catch {
      message.error("Impossible de charger le journal d'audit");
      setLignes([]);
      setLibelles({});
      setTotal(0);
    } finally {
      setChargement(false);
    }
  }, [entite, entiteId, utilisateurId, operation, periode, page, limit]);

  useEffect(() => {
    charger();
  }, [charger]);

  function reinitialiser() {
    setEntite(undefined);
    setOperation(undefined);
    setUtilisateurId(undefined);
    setEntiteId('');
    setPeriode(null);
    setPage(1);
  }

  const colonnes: ColumnsType<LigneAudit> = [
    {
      title: t('table.timestamp'),
      dataIndex: 'horodatage',
      width: 170,
      render: (v: string) => (
        <Text style={{ fontSize: 13 }}>{dayjs(v).format('DD/MM/YYYY HH:mm:ss')}</Text>
      ),
    },
    {
      title: t('table.action'),
      dataIndex: 'action',
      width: 150,
      render: (_: string, l) => (
        <Tag color={COULEUR_ACTION[l.action] ?? 'default'}>
          {t(`operation.${l.action}`, { defaultValue: l.actionLibelle })}
        </Tag>
      ),
    },
    {
      // Ce qui a été touché, désigné par son nom métier plutôt que par son
      // UUID : « ASC-2026-000012 — ESSOMBA Jean » est exploitable, pas
      // « 7f3a91e0-… ».
      title: t('table.target'),
      dataIndex: 'cible',
      render: (v: string, l) => (
        <div>
          <Text strong style={{ fontSize: 13 }}>{v}</Text>
          <div style={{ fontSize: 12, color: '#6b7280' }}>
            {t(`entities.${l.entite}`, { defaultValue: l.entiteLibelle })}
            {l.champsModifies?.length > 0 && (
              <> · {l.champsModifies.length} champ{l.champsModifies.length > 1 ? 's' : ''}</>
            )}
          </div>
        </div>
      ),
    },
    {
      title: t('table.author'),
      dataIndex: 'utilisateur',
      width: 190,
      render: (u: UtilisateurAudit | null) =>
        u ? (
          <div>
            <Text style={{ fontSize: 13 }}>{u.nomComplet}</Text>
            <div style={{ fontSize: 11, color: '#9ca3af' }}>{u.email}</div>
          </div>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            {t('system')}
          </Text>
        ),
    },
    {
      title: t('table.detail'),
      key: 'detail',
      width: 110,
      render: (_: unknown, l) => (
        <Button size="small" onClick={() => setDetail(l)}>
          {t('table.view')}
        </Button>
      ),
    },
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
            <FileSearchOutlined style={{ marginRight: 8 }} />
            {t('title')}
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            {t('subtitle')}
          </Text>
        </div>
        <Button icon={<ReloadOutlined />} onClick={charger}>
          Actualiser
        </Button>
      </div>

      <Card
        style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginBottom: 16 }}
        styles={{ body: { padding: isMobile ? 12 : 16 } }}
      >
        <Space wrap size={12} style={{ width: '100%' }}>
          <Select
            allowClear
            placeholder={t('filters.entity')}
            style={{ width: 200 }}
            value={entite}
            onChange={(v) => {
              setEntite(v);
              setPage(1);
            }}
            options={ENTITES}
          />
          <Select
            allowClear
            placeholder={t('filters.operation')}
            style={{ width: 200 }}
            value={operation}
            onChange={(v) => {
              setOperation(v);
              setPage(1);
            }}
            options={ACTIONS}
          />
          {utilisateurs.length > 0 ? (
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Utilisateur"
              style={{ width: 240 }}
              value={utilisateurId}
              onChange={(v) => {
                setUtilisateurId(v);
                setPage(1);
              }}
              options={utilisateurs.map((u) => ({
                value: u.id,
                label: `${u.prenom} ${u.nom}`.trim() || u.email,
              }))}
            />
          ) : (
            <Input
              allowClear
              placeholder="Identifiant utilisateur"
              style={{ width: 240 }}
              value={utilisateurId ?? ''}
              onChange={(e) => {
                setUtilisateurId(e.target.value || undefined);
                setPage(1);
              }}
            />
          )}
          <Input
            allowClear
            placeholder="Identifiant de l'objet"
            style={{ width: 240 }}
            value={entiteId}
            onChange={(e) => {
              setEntiteId(e.target.value);
              setPage(1);
            }}
          />
          <RangePicker
            format="DD/MM/YYYY"
            value={periode}
            onChange={(v) => {
              setPeriode(v as typeof periode);
              setPage(1);
            }}
            placeholder={[t('filters.periodStart'), t('filters.periodEnd')]}
          />
          <Button onClick={reinitialiser}>{t('filters.reset')}</Button>
        </Space>
      </Card>

      <Table<LigneAudit>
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

      <Drawer
        title={t('detail.drawerTitle')}
        open={!!detail}
        onClose={() => setDetail(null)}
        width={isMobile ? '100%' : 720}
      >
        {detail && (
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Descriptions
              size="small"
              column={1}
              labelStyle={{ color: '#6b7280', fontWeight: 500, fontSize: 12 }}
              contentStyle={{ fontSize: 13 }}
            >
              <Descriptions.Item label="Horodatage">
                {dayjs(detail.horodatage).format('DD/MM/YYYY HH:mm:ss')}
              </Descriptions.Item>
              <Descriptions.Item label="Action">
                <Tag color={COULEUR_ACTION[detail.action] ?? 'default'}>
                  {detail.actionLibelle}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('table.target')}>
                <Text strong>{detail.cible}</Text>
                <div style={{ fontSize: 12, color: '#6b7280' }}>
                  {detail.entiteLibelle}
                </div>
              </Descriptions.Item>
              <Descriptions.Item label={t('table.author')}>
                {detail.utilisateur ? (
                  <>
                    {detail.utilisateur.nomComplet}
                    <div style={{ fontSize: 12, color: '#9ca3af' }}>
                      {detail.utilisateur.email}
                    </div>
                  </>
                ) : (
                  t('system')
                )}
              </Descriptions.Item>
              <Descriptions.Item label={t('table.technicalRef')}>
                <Text code style={{ fontSize: 11 }}>
                  {detail.entiteId}
                </Text>
              </Descriptions.Item>
            </Descriptions>

            <div>
              <Text strong style={{ fontSize: 13 }}>
                {estCreation(detail.action)
                  ? t('detail.recordedValues')
                  : detail.action === 'REMOVE'
                    ? t('detail.deletedValues')
                    : t('detail.changedFields')}
              </Text>
              <div style={{ marginTop: 8 }}>
                <DiffAvantApres
                  avant={detail.avant}
                  apres={detail.apres}
                  champs={detail.champsModifies}
                  libelles={libelles}
                  masquerAvant={estCreation(detail.action)}
                  vide={t('detail.noChange')}
                />
              </div>
            </div>
          </Space>
        )}
      </Drawer>
    </div>
  );
}

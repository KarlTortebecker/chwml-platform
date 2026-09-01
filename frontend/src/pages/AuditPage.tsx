import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { api } from '../lib/api';
import { DiffAvantApres } from '../components/DiffAvantApres';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;
const { RangePicker } = DatePicker;

type Operation = 'INSERT' | 'UPDATE' | 'REMOVE';

interface LigneAudit {
  id: string;
  entite: string;
  entiteId: string;
  operation: Operation;
  utilisateurId: string | null;
  horodatage: string;
  avant: Record<string, unknown> | null;
  apres: Record<string, unknown> | null;
}

interface PageAudit {
  data: LigneAudit[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

interface UtilisateurAudit {
  id: string;
  email: string;
  nom: string;
  prenom: string;
}

const COULEUR_OPERATION: Record<Operation, string> = {
  INSERT: 'green',
  UPDATE: 'blue',
  REMOVE: 'red',
};

const ORDRE_OPERATIONS: Operation[] = ['INSERT', 'UPDATE', 'REMOVE'];

/**
 * Entités effectivement tracées par le journal générique
 * (backend/src/audit/entites-auditees.ts, sink « generique »). L'agrégat ASCp
 * a sa propre chronologie, consultable depuis l'onglet Historique de la fiche.
 */
const VALEURS_ENTITES = ['User', 'Role', 'Permission', 'RolePermission', 'UserRoleAssignment', 'Menu'];

/**
 * Journal d'audit applicatif (§6.5 : « enregistrer toutes les opérations dans
 * un journal d'audit — horodatage, utilisateur, anciennes et nouvelles
 * valeurs »).
 */
export function AuditPage() {
  const { t } = useTranslation('audit');
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const LIBELLE_OPERATION = Object.fromEntries(
    ORDRE_OPERATIONS.map((value) => [value, t(`operation.${value}`)]),
  ) as Record<Operation, string>;
  const ENTITES = VALEURS_ENTITES.map((value) => ({
    value,
    label: t(`entities.${value}`),
  }));

  const [lignes, setLignes] = useState<LigneAudit[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [chargement, setChargement] = useState(false);
  const [detail, setDetail] = useState<LigneAudit | null>(null);

  // Filtres
  const [entite, setEntite] = useState<string | undefined>();
  const [operation, setOperation] = useState<Operation | undefined>();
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

  const nomsUtilisateurs = useMemo(() => {
    const m = new Map<string, string>();
    utilisateurs.forEach((u) => m.set(u.id, `${u.prenom} ${u.nom}`.trim() || u.email));
    return m;
  }, [utilisateurs]);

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
      setTotal(data.total);
    } catch {
      message.error(t('errors.load'));
      setLignes([]);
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
      title: t('table.operation'),
      dataIndex: 'operation',
      width: 130,
      render: (v: Operation) => (
        <Tag color={COULEUR_OPERATION[v]}>{LIBELLE_OPERATION[v] ?? v}</Tag>
      ),
    },
    {
      title: t('table.entity'),
      dataIndex: 'entite',
      width: 170,
      render: (v: string) => (
        <Text strong style={{ fontSize: 13 }}>
          {ENTITES.find((e) => e.value === v)?.label ?? v}
        </Text>
      ),
    },
    {
      title: t('table.objectId'),
      dataIndex: 'entiteId',
      width: 200,
      responsive: ['lg'] as ('lg')[],
      render: (v: string) => (
        <Text code style={{ fontSize: 11 }}>
          {v}
        </Text>
      ),
    },
    {
      title: t('table.author'),
      dataIndex: 'utilisateurId',
      render: (v: string | null) =>
        v ? (
          <Text style={{ fontSize: 13 }}>{nomsUtilisateurs.get(v) ?? v}</Text>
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
          {t('common:actions.view')}
        </Button>
      ),
    },
  ];

  return (
    <div style={{ maxWidth: 1300, margin: '0 auto' }}>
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
          <Title level={4} style={{ margin: 0, color: '#0d4f3c' }}>
            <FileSearchOutlined style={{ marginRight: 8 }} />
            {t('title')}
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            {t('subtitle')}
          </Text>
        </div>
        <Button icon={<ReloadOutlined />} onClick={charger}>
          {t('common:actions.refresh')}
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
            style={{ width: 170 }}
            value={operation}
            onChange={(v) => {
              setOperation(v);
              setPage(1);
            }}
            options={(Object.keys(LIBELLE_OPERATION) as Operation[]).map((o) => ({
              value: o,
              label: LIBELLE_OPERATION[o],
            }))}
          />
          {utilisateurs.length > 0 ? (
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={t('filters.user')}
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
              placeholder={t('filters.userId')}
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
            placeholder={t('filters.objectId')}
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
          <Button onClick={reinitialiser}>{t('common:actions.reset')}</Button>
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
          showTotal: (tot, r) => t('common:table.total', { from: r[0], to: r[1], total: tot }),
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
              <Descriptions.Item label={t('table.timestamp')}>
                {dayjs(detail.horodatage).format('DD/MM/YYYY HH:mm:ss')}
              </Descriptions.Item>
              <Descriptions.Item label={t('table.operation')}>
                <Tag color={COULEUR_OPERATION[detail.operation]}>
                  {LIBELLE_OPERATION[detail.operation] ?? detail.operation}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label={t('table.entity')}>
                {ENTITES.find((e) => e.value === detail.entite)?.label ?? detail.entite}
              </Descriptions.Item>
              <Descriptions.Item label={t('detail.objectId')}>
                <Text code style={{ fontSize: 12 }}>
                  {detail.entiteId}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label={t('table.author')}>
                {detail.utilisateurId
                  ? (nomsUtilisateurs.get(detail.utilisateurId) ?? detail.utilisateurId)
                  : t('system')}
              </Descriptions.Item>
            </Descriptions>

            <div>
              <Text strong style={{ fontSize: 13 }}>
                {detail.operation === 'INSERT'
                  ? t('detail.recordedValues')
                  : detail.operation === 'REMOVE'
                    ? t('detail.deletedValues')
                    : t('detail.changedFields')}
              </Text>
              <div style={{ marginTop: 8 }}>
                <DiffAvantApres
                  avant={detail.avant}
                  apres={detail.apres}
                  masquerAvant={detail.operation === 'INSERT'}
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

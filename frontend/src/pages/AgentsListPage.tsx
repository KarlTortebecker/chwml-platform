import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Input, Select, Button, Tag, Space, Typography, Card, Row, Col, Tooltip, Grid,
} from 'antd';
import { SearchOutlined, PlusOutlined, EyeOutlined, EditOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useAgentsStore, type Ascp } from '../store/agents.store';
import { useAuthStore } from '../store/auth.store';
import { DataTable, type ExportColumn } from '../components/DataTable';
import { ExportModal, type ExportFilterField } from '../components/ExportModal';

const { useBreakpoint } = Grid;
const { Title } = Typography;

const REGIONS = [
  'Adamaoua', 'Centre', 'Est', 'Extrême-Nord', 'Littoral',
  'Nord', 'Nord-Ouest', 'Ouest', 'Sud', 'Sud-Ouest',
];

const EXPORT_COLUMNS: ExportColumn<Ascp>[] = [
  { label: 'Code ASCp',   value: (r) => r.codeAscp ?? '' },
  { label: 'Nom complet', value: (r) => r.nomComplet },
  { label: 'Téléphone',   value: (r) => (r.telephone as string) ?? '' },
  { label: 'Région',      value: (r) => (r.adresse as { region?: string } | undefined)?.region ?? '' },
  { label: 'Sexe',        value: (r) => (r.sexe as string) ?? '' },
  { label: 'Statut',      value: (r) => r.statutFonctionnel },
  { label: 'Fiche validée', value: (r) => r.valide ? 'Oui' : 'Non' },
];

const EXPORT_FILTER_FIELDS: ExportFilterField[] = [
  {
    key: 'search',
    label: 'Recherche',
    type: 'text',
    placeholder: 'Nom, code ASCp…',
  },
  {
    key: 'region',
    label: 'Région',
    type: 'select',
    options: REGIONS.map((r) => ({ value: r, label: r })),
  },
  {
    key: 'sexe',
    label: 'Sexe',
    type: 'select',
    options: [
      { value: 'MASCULIN', label: '♂ Masculin' },
      { value: 'FEMININ', label: '♀ Féminin' },
    ],
  },
  {
    key: 'statut',
    label: 'Statut',
    type: 'select',
    options: [
      { value: 'ACTIF', label: 'Actif' },
      { value: 'INACTIF', label: 'Inactif' },
      { value: 'DECEDE', label: 'Décédé' },
    ],
  },
];

export function AgentsListPage() {
  const navigate  = useNavigate();
  const { page, isLoading, fetchAgents } = useAgentsStore();
  const { hasRole } = useAuthStore();
  const canEdit = hasRole('ADMIN_NATIONAL') || hasRole('EQUIPE_CADRE_DISTRICT') || hasRole('ADMIN') || hasRole('AGENT_SAISIE');
  const screens   = useBreakpoint();
  const isMobile  = !screens.md;

  const [filters, setFilters]         = useState<Record<string, string>>({});
  const [searchText, setSearchText]   = useState('');
  const [exportOpen, setExportOpen]   = useState(false);
  const filtersRef  = useRef(filters);
  const searchRef   = useRef(searchText);
  useEffect(() => { filtersRef.current = filters; },     [filters]);
  useEffect(() => { searchRef.current  = searchText; },  [searchText]);

  useEffect(() => {
    fetchAgents({ limit: 20, page: 1 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAgents({ ...filtersRef.current, search: searchText, limit: 20, page: 1 });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchText, fetchAgents]);

  const applyFilters = (newFilters: Record<string, string>) => {
    const merged = { ...filters, ...newFilters };
    setFilters(merged);
    fetchAgents({ ...merged, search: searchText, limit: 20, page: 1 });
  };

  /* Default filters to pre-fill the export modal */
  const currentDefaultFilters: Record<string, string> = {
    ...(searchText ? { search: searchText } : {}),
    ...Object.fromEntries(Object.entries(filtersRef.current).filter(([, v]) => !!v)),
  };

  const columns: ColumnsType<Ascp> = [
    {
      title: 'Code ASCp',
      dataIndex: 'codeAscp',
      width: 150,
      render: (v) => v
        ? <span style={{ fontFamily: 'monospace', color: '#0d4f3c', fontWeight: 600 }}>{v}</span>
        : <span style={{ color: '#d1d5db' }}>—</span>,
    },
    {
      title: 'Nom complet',
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600, color: '#111827' }}>{r.nomComplet ?? r.prenom}</div>
          {r.telephone && (
            <div style={{ fontSize: 12, color: '#6b7280' }}>{r.telephone as string}</div>
          )}
        </div>
      ),
    },
    {
      title: 'Région',
      key: 'region',
      width: 130,
      render: (_, r) => {
        const region = (r.adresse as { region?: string } | undefined)?.region;
        return region
          ? <Tag style={{ fontSize: 12 }}>{region}</Tag>
          : <span style={{ color: '#d1d5db' }}>—</span>;
      },
    },
    {
      title: 'Sexe',
      dataIndex: 'sexe',
      width: 90,
      render: (v) => v
        ? <span style={{ fontSize: 13 }}>{v === 'MASCULIN' ? '♂ M' : '♀ F'}</span>
        : <span style={{ color: '#d1d5db' }}>—</span>,
    },
    {
      title: 'Statut',
      dataIndex: 'statutFonctionnel',
      width: 100,
      render: (v) => (
        <Tag
          color={v === 'ACTIF' ? 'green' : v === 'DECEDE' ? 'red' : 'orange'}
          style={{ borderRadius: 20, fontWeight: 500 }}
        >
          {v}
        </Tag>
      ),
    },
    {
      title: 'Fiche',
      dataIndex: 'valide',
      width: 90,
      render: (v) => (
        <Tag color={v ? 'green' : 'default'} style={{ borderRadius: 20 }}>
          {v ? '✓ Validée' : 'Brouillon'}
        </Tag>
      ),
    },
    {
      title: 'Actions',
      width: 80,
      render: (_, r) => (
        <Space size={4}>
          <Tooltip title="Voir la fiche">
            <Button
              size="small" type="text" icon={<EyeOutlined />}
              onClick={(e) => { e.stopPropagation(); navigate(`/agents/${r.id}`); }}
            />
          </Tooltip>
          {canEdit && (
            <Tooltip title="Modifier">
              <Button
                size="small" type="text" icon={<EditOutlined />}
                onClick={(e) => { e.stopPropagation(); navigate(`/agents/${r.id}/edit`); }}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        alignItems: 'flex-start', marginBottom: isMobile ? 12 : 24, gap: 8,
      }}>
        <div>
          <Title level={isMobile ? 4 : 3} style={{ margin: 0, color: '#111827' }}>
            Registre ASCp
          </Title>
          <span style={{ color: '#6b7280', fontSize: 13 }}>
            {page?.total?.toLocaleString('fr-FR') ?? '—'} agents enregistrés
          </span>
        </div>
        {canEdit && (
          <Button
            type="primary" icon={<PlusOutlined />}
            onClick={() => navigate('/agents/new')}
            style={{ background: '#0d4f3c', borderColor: '#0d4f3c', borderRadius: 8, flexShrink: 0 }}
          >
            {isMobile ? null : 'Nouvel ASCp'}
          </Button>
        )}
      </div>

      <Card style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginBottom: 16 }}>
        <Row gutter={[10, 10]}>
          <Col xs={24} sm={8} lg={6}>
            <Input
              placeholder="Rechercher nom, code ASCp…"
              prefix={<SearchOutlined style={{ color: '#9ca3af' }} />}
              allowClear
              style={{ borderRadius: 8 }}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </Col>
          <Col xs={12} sm={6} lg={4}>
            <Select
              placeholder="Région" allowClear style={{ width: '100%' }}
              options={REGIONS.map((r) => ({ value: r, label: r }))}
              onChange={(v) => applyFilters({ region: v ?? '' })}
            />
          </Col>
          <Col xs={12} sm={6} lg={4}>
            <Select
              placeholder="Sexe" allowClear style={{ width: '100%' }}
              options={[
                { value: 'MASCULIN', label: '♂ Masculin' },
                { value: 'FEMININ', label: '♀ Féminin' },
              ]}
              onChange={(v) => applyFilters({ sexe: v ?? '' })}
            />
          </Col>
          <Col xs={12} sm={6} lg={4}>
            <Select
              placeholder="Statut" allowClear style={{ width: '100%' }}
              options={[
                { value: 'ACTIF', label: 'Actif' },
                { value: 'INACTIF', label: 'Inactif' },
                { value: 'DECEDE', label: 'Décédé' },
              ]}
              onChange={(v) => applyFilters({ statut: v ?? '' })}
            />
          </Col>
        </Row>
      </Card>

      <Card style={{ borderRadius: 12, border: '1px solid #f3f4f6' }}>
        <DataTable<Ascp>
          columns={columns}
          dataSource={page?.data ?? []}
          rowKey="id"
          loading={isLoading}
          onRow={(r) => ({ onClick: () => navigate(`/agents/${r.id}`), style: { cursor: 'pointer' } })}
          onExportClick={() => setExportOpen(true)}
          pagination={{
            total: page?.total,
            pageSize: page?.limit ?? 20,
            current: page?.page ?? 1,
            onChange: (p, size) =>
              fetchAgents({ ...filters, search: searchText, page: p, limit: size }),
            onShowSizeChange: (_, size) =>
              fetchAgents({ ...filters, search: searchText, page: 1, limit: size }),
          }}
        />
      </Card>

      <ExportModal<Ascp>
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Registre ASCp"
        filename="registre-ascp"
        endpoint="/ascp"
        exportColumns={EXPORT_COLUMNS}
        filterFields={EXPORT_FILTER_FIELDS}
        defaultFilters={currentDefaultFilters}
      />
    </div>
  );
}

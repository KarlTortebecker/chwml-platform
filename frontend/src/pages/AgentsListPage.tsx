import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Input, InputNumber, Select, Button, Tag, Space, Typography, Card, Row, Col, Tooltip, Grid,
} from 'antd';
import { SearchOutlined, PlusOutlined, EyeOutlined, EditOutlined } from '@ant-design/icons';
import type { ColumnsType, TableProps } from 'antd/es/table';
import { useTranslation } from 'react-i18next';
import { useAgentsStore, type Ascp } from '../store/agents.store';
import { useAuthStore } from '../store/auth.store';
import { DataTable, type ExportColumn } from '../components/DataTable';
import { ExportModal, type ExportFilterField } from '../components/ExportModal';

const { useBreakpoint } = Grid;
const { Title } = Typography;

export function AgentsListPage() {
  const navigate  = useNavigate();
  const { t }     = useTranslation('ascp');
  const { page, isLoading, fetchAgents } = useAgentsStore();
  const { hasRole } = useAuthStore();
  const canEdit = hasRole('ADMIN_NATIONAL') || hasRole('EQUIPE_CADRE_DISTRICT') || hasRole('ADMIN') || hasRole('AGENT_SAISIE');
  const screens   = useBreakpoint();
  const isMobile  = !screens.md;

  const REGIONS = t('regions', { returnObjects: true }) as string[];

  const EXPORT_COLUMNS: ExportColumn<Ascp>[] = [
    { label: t('list.export.columns.code'),   value: (r) => r.codeAscp ?? '' },
    { label: t('list.export.columns.fullName'), value: (r) => r.nomComplet },
    { label: t('list.export.columns.telephone'),   value: (r) => (r.telephone as string) ?? '' },
    { label: t('list.export.columns.region'),      value: (r) => (r.adresse as { region?: string } | undefined)?.region ?? '' },
    { label: t('list.export.columns.sexe'),        value: (r) => (r.sexe as string) ?? '' },
    { label: t('list.export.columns.statut'),      value: (r) => r.statutFonctionnel },
    { label: t('list.export.columns.ficheValidee'), value: (r) => r.valide ? t('list.export.columns.oui') : t('list.export.columns.non') },
  ];

  const EXPORT_FILTER_FIELDS: ExportFilterField[] = [
    {
      key: 'search',
      label: t('list.export.filters.search.label'),
      type: 'text',
      placeholder: t('list.export.filters.search.placeholder'),
    },
    {
      key: 'region',
      label: t('list.export.filters.region.label'),
      type: 'select',
      options: REGIONS.map((r) => ({ value: r, label: r })),
    },
    {
      key: 'sexe',
      label: t('list.export.filters.sexe.label'),
      type: 'select',
      options: [
        { value: 'MASCULIN', label: t('list.export.filters.sexe.male') },
        { value: 'FEMININ', label: t('list.export.filters.sexe.female') },
      ],
    },
    {
      key: 'statut',
      label: t('list.export.filters.statut.label'),
      type: 'select',
      options: [
        { value: 'ACTIF', label: t('list.export.filters.statut.actif') },
        { value: 'INACTIF', label: t('list.export.filters.statut.inactif') },
        { value: 'DECEDE', label: t('list.export.filters.statut.decede') },
      ],
    },
  ];

  const [filters, setFilters]         = useState<Record<string, string>>({});
  const [searchText, setSearchText]   = useState('');
  const [exportOpen, setExportOpen]   = useState(false);
  const [tri, setTri] = useState<{ sortBy?: string; sortOrder?: 'ASC' | 'DESC' }>({});
  const filtersRef  = useRef(filters);
  const searchRef   = useRef(searchText);
  const triRef      = useRef(tri);
  useEffect(() => { filtersRef.current = filters; },     [filters]);
  useEffect(() => { searchRef.current  = searchText; },  [searchText]);
  useEffect(() => { triRef.current     = tri; },         [tri]);

  useEffect(() => {
    fetchAgents({ limit: 20, page: 1 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAgents({ ...filtersRef.current, ...triRef.current, search: searchText, limit: 20, page: 1 });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchText, fetchAgents]);

  const applyFilters = (newFilters: Record<string, string>) => {
    const merged = { ...filters, ...newFilters };
    setFilters(merged);
    fetchAgents({ ...merged, ...tri, search: searchText, limit: 20, page: 1 });
  };

  /** Tri serveur déclenché par un clic sur l'en-tête d'une colonne triable. */
  const handleTableChange: NonNullable<TableProps<Ascp>['onChange']> = (pagination, _f, sorter) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const nouveauTri = s?.order
      ? { sortBy: String(s.columnKey ?? s.field), sortOrder: s.order === 'ascend' ? ('ASC' as const) : ('DESC' as const) }
      : {};
    setTri(nouveauTri);
    fetchAgents({
      ...filters, ...nouveauTri, search: searchText,
      page: pagination.current ?? 1, limit: pagination.pageSize ?? 20,
    });
  };

  /* Default filters to pre-fill the export modal */
  const currentDefaultFilters: Record<string, string> = {
    ...(searchText ? { search: searchText } : {}),
    ...Object.fromEntries(Object.entries(filtersRef.current).filter(([, v]) => !!v)),
  };

  const columns: ColumnsType<Ascp> = [
    {
      title: t('list.columns.code'),
      dataIndex: 'codeAscp',
      width: 150,
      sorter: true,
      render: (v) => v
        ? <span style={{ fontFamily: 'monospace', color: '#0d4f3c', fontWeight: 600 }}>{v}</span>
        : <span style={{ color: '#d1d5db' }}>—</span>,
    },
    {
      title: t('list.columns.fullName'),
      key: 'nomComplet',
      sorter: true,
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
      title: t('list.columns.region'),
      key: 'region',
      width: 130,
      sorter: true,
      render: (_, r) => {
        const region = (r.adresse as { region?: string } | undefined)?.region;
        return region
          ? <Tag style={{ fontSize: 12 }}>{region}</Tag>
          : <span style={{ color: '#d1d5db' }}>—</span>;
      },
    },
    {
      title: t('list.columns.sexe'),
      dataIndex: 'sexe',
      width: 90,
      render: (v) => v
        ? <span style={{ fontSize: 13 }}>{v === 'MASCULIN' ? '♂ M' : '♀ F'}</span>
        : <span style={{ color: '#d1d5db' }}>—</span>,
    },
    {
      title: t('list.columns.statut'),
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
      title: t('list.columns.fiche'),
      dataIndex: 'valide',
      width: 90,
      render: (v) => (
        <Tag color={v ? 'green' : 'default'} style={{ borderRadius: 20 }}>
          {v ? t('list.recordTag.validated') : t('list.recordTag.draft')}
        </Tag>
      ),
    },
    {
      title: t('list.columns.actions'),
      width: 80,
      render: (_, r) => (
        <Space size={4}>
          <Tooltip title={t('list.actionsTooltip.view')}>
            <Button
              size="small" type="text" icon={<EyeOutlined />}
              onClick={(e) => { e.stopPropagation(); navigate(`/agents/${r.id}`); }}
            />
          </Tooltip>
          {canEdit && (
            <Tooltip title={t('list.actionsTooltip.edit')}>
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
            {t('list.title')}
          </Title>
          <span style={{ color: '#6b7280', fontSize: 13 }}>
            {t('list.subtitle', { count: page?.total?.toLocaleString('fr-FR') ?? '—' })}
          </span>
        </div>
        {canEdit && (
          <Button
            type="primary" icon={<PlusOutlined />}
            onClick={() => navigate('/agents/new')}
            style={{ background: '#0d4f3c', borderColor: '#0d4f3c', borderRadius: 8, flexShrink: 0 }}
          >
            {isMobile ? null : t('list.newButton')}
          </Button>
        )}
      </div>

      <Card style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginBottom: 16 }}>
        <Row gutter={[10, 10]}>
          <Col xs={24} sm={8} lg={6}>
            <Input
              placeholder={t('list.search.placeholder')}
              prefix={<SearchOutlined style={{ color: '#9ca3af' }} />}
              allowClear
              style={{ borderRadius: 8 }}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </Col>
          <Col xs={12} sm={6} lg={4}>
            <Select
              placeholder={t('list.filters.region')} allowClear style={{ width: '100%' }}
              options={REGIONS.map((r) => ({ value: r, label: r }))}
              onChange={(v) => applyFilters({ region: v ?? '' })}
            />
          </Col>
          <Col xs={12} sm={6} lg={4}>
            <Select
              placeholder={t('list.filters.sexe')} allowClear style={{ width: '100%' }}
              options={[
                { value: 'MASCULIN', label: t('list.export.filters.sexe.male') },
                { value: 'FEMININ', label: t('list.export.filters.sexe.female') },
              ]}
              onChange={(v) => applyFilters({ sexe: v ?? '' })}
            />
          </Col>
          <Col xs={12} sm={6} lg={4}>
            <Select
              placeholder={t('list.filters.statut')} allowClear style={{ width: '100%' }}
              options={[
                { value: 'ACTIF', label: t('list.export.filters.statut.actif') },
                { value: 'INACTIF', label: t('list.export.filters.statut.inactif') },
                { value: 'DECEDE', label: t('list.export.filters.statut.decede') },
              ]}
              onChange={(v) => applyFilters({ statut: v ?? '' })}
            />
          </Col>
          <Col xs={12} sm={6} lg={3}>
            <InputNumber
              placeholder={t('list.filters.ageMin')} min={0} max={150} style={{ width: '100%' }}
              onChange={(v) => applyFilters({ ageMin: v != null ? String(v) : '' })}
            />
          </Col>
          <Col xs={12} sm={6} lg={3}>
            <InputNumber
              placeholder={t('list.filters.ageMax')} min={0} max={150} style={{ width: '100%' }}
              onChange={(v) => applyFilters({ ageMax: v != null ? String(v) : '' })}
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
          onChange={handleTableChange}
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
        title={t('list.export.title')}
        filename="registre-ascp"
        endpoint="/ascp"
        exportColumns={EXPORT_COLUMNS}
        filterFields={EXPORT_FILTER_FIELDS}
        defaultFilters={currentDefaultFilters}
      />
    </div>
  );
}

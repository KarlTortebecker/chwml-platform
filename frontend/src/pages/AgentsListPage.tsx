import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Table, Input, Select, Button, Tag, Space, Typography, Card, Row, Col, Tooltip,
} from 'antd';
import { SearchOutlined, PlusOutlined, EyeOutlined, EditOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useAgentsStore, type Ascp } from '../store/agents.store';
import { useAuthStore } from '../store/auth.store';

const { Title } = Typography;

const REGIONS = [
  'Adamaoua','Centre','Est','Extrême-Nord','Littoral',
  'Nord','Nord-Ouest','Ouest','Sud','Sud-Ouest',
];

export function AgentsListPage() {
  const navigate = useNavigate();
  const { page, isLoading, fetchAgents } = useAgentsStore();
  const { hasRole } = useAuthStore();
  const canEdit = hasRole('ADMIN_NATIONAL') || hasRole('EQUIPE_CADRE_DISTRICT') || hasRole('ADMIN') || hasRole('AGENT_SAISIE');

  const [filters, setFilters] = useState<Record<string, string>>({});
  const [searchText, setSearchText] = useState('');
  // Ref pour éviter stale closure dans l'effet debounce
  const filtersRef = useRef(filters);
  useEffect(() => { filtersRef.current = filters; }, [filters]);

  useEffect(() => {
    fetchAgents({ limit: 20, page: 1 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Debounce : attend 350 ms après la dernière frappe avant d'envoyer la requête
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

  const columns: ColumnsType<Ascp> = [
    {
      title: 'Code ASCp',
      dataIndex: 'codeAscp',
      width: 140,
      render: (v) => v ? (
        <span style={{ fontFamily: 'monospace', color: '#0d4f3c', fontWeight: 600 }}>{v}</span>
      ) : <span style={{ color: '#d1d5db' }}>—</span>,
    },
    {
      title: 'Nom complet',
      render: (_, r) => (
        <div>
          <div style={{ fontWeight: 600, color: '#111827' }}>{r.nomComplet ?? r.prenom}</div>
          {r.telephone && <div style={{ fontSize: 12, color: '#6b7280' }}>{r.telephone as string}</div>}
        </div>
      ),
    },
    {
      title: 'Statut',
      dataIndex: 'statutFonctionnel',
      width: 110,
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
      width: 90,
      render: (_, r) => (
        <Space size={4}>
          <Tooltip title="Voir la fiche">
            <Button
              size="small" type="text" icon={<EyeOutlined />}
              onClick={() => navigate(`/agents/${r.id}`)}
            />
          </Tooltip>
          {canEdit && (
            <Tooltip title="Modifier">
              <Button
                size="small" type="text" icon={<EditOutlined />}
                onClick={() => navigate(`/agents/${r.id}/edit`)}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <Title level={3} style={{ margin: 0, color: '#111827' }}>Registre ASCp</Title>
          <span style={{ color: '#6b7280', fontSize: 14 }}>
            {page?.total?.toLocaleString() ?? '—'} agents enregistrés
          </span>
        </div>
        {canEdit && (
          <Button
            type="primary" icon={<PlusOutlined />}
            onClick={() => navigate('/agents/new')}
            style={{ background: '#0d4f3c', borderColor: '#0d4f3c', borderRadius: 8, height: 38 }}
          >
            Nouvel ASCp
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginBottom: 16 }}>
        <Row gutter={[12, 12]}>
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
          <Col xs={12} sm={8} lg={5}>
            <Select
              placeholder="Région"
              allowClear
              style={{ width: '100%', borderRadius: 8 }}
              options={REGIONS.map((r) => ({ value: r, label: r }))}
              onChange={(v) => applyFilters({ region: v ?? '' })}
            />
          </Col>
          <Col xs={12} sm={8} lg={5}>
            <Select
              placeholder="Statut"
              allowClear
              style={{ width: '100%' }}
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
        <Table
          dataSource={page?.data ?? []}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          pagination={{
            total: page?.total,
            pageSize: page?.limit ?? 20,
            current: page?.page ?? 1,
            showSizeChanger: true,
            pageSizeOptions: ['10', '20', '50', '100'],
            showTotal: (total, range) => `${range[0]}–${range[1]} sur ${total} agents`,
            onChange: (p, size) => fetchAgents({ ...filters, search: searchText, page: p, limit: size }),
            onShowSizeChange: (_, size) => fetchAgents({ ...filters, search: searchText, page: 1, limit: size }),
            style: { marginBottom: 0 },
          }}
          size="small"
          rowClassName={() => 'chwml-row'}
          onRow={(r) => ({ onClick: () => navigate(`/agents/${r.id}`) , style: { cursor: 'pointer' } })}
        />
      </Card>
    </div>
  );
}

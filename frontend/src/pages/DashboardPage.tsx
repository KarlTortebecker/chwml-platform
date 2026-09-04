import { useEffect } from 'react';
import { Row, Col, Card, Statistic, Table, Tag, Typography, Skeleton } from 'antd';
import { TeamOutlined, CheckCircleOutlined, StopOutlined, GlobalOutlined } from '@ant-design/icons';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { useTranslation } from 'react-i18next';
import { useAgentsStore } from '../store/agents.store';

const { Title } = Typography;

const REGION_COLORS = [
  '#0d4f3c','#1a7a5e','#2da67e','#4cbf95','#74d4ae',
  '#9de3c6','#b8edda','#0b3d2e','#0f5c45','#17876a',
];

export function DashboardPage() {
  const { t } = useTranslation('dashboard');
  const { stats, page, fetchStats, fetchAgents, isLoading } = useAgentsStore();

  useEffect(() => {
    fetchStats();
    fetchAgents({ limit: 10 });
  }, []);

  const columns = [
    {
      title: t('table.code'),
      dataIndex: 'codeAscp',
      render: (v: string) => v ?? <span style={{ color: '#9ca3af' }}>—</span>,
    },
    {
      title: t('table.fullName'),
      render: (_: unknown, r: { prenom: string; nomComplet: string }) =>
        r.nomComplet ?? r.prenom ?? '—',
    },
    {
      title: t('table.status'),
      dataIndex: 'statutFonctionnel',
      render: (v: string) => (
        <Tag color={v === 'ACTIF' ? 'green' : v === 'DECEDE' ? 'red' : 'orange'}>
          {v}
        </Tag>
      ),
    },
    {
      title: t('table.record'),
      dataIndex: 'valide',
      render: (v: boolean) => <Tag color={v ? 'green' : 'default'}>{v ? t('table.validated') : t('table.draft')}</Tag>,
    },
  ];

  return (
    <div style={{ padding: '0 0 40px' }}>
      <Title level={3} style={{ color: '#111827', marginBottom: 24 }}>
        {t('title')}
      </Title>

      {/* KPI cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {[
          {
            title: t('kpi.total'),
            value: stats?.total ?? 0,
            icon: <TeamOutlined />,
            color: '#0d4f3c',
            bg: '#f0faf6',
          },
          {
            title: t('kpi.active'),
            value: stats?.actifs ?? 0,
            icon: <CheckCircleOutlined />,
            color: '#059669',
            bg: '#ecfdf5',
          },
          {
            title: t('kpi.inactive'),
            value: stats?.inactifs ?? 0,
            icon: <StopOutlined />,
            color: '#dc2626',
            bg: '#fef2f2',
          },
          {
            title: t('kpi.regions'),
            value: stats?.parRegion?.length ?? 0,
            icon: <GlobalOutlined />,
            color: '#7c3aed',
            bg: '#f5f3ff',
          },
        ].map((kpi) => (
          <Col xs={24} sm={12} lg={6} key={kpi.title}>
            <Card
              style={{ borderRadius: 12, border: '1px solid #f3f4f6' }}
              styles={{ body: { padding: '20px 24px' } }}
            >
              {stats ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                  <div style={{
                    width: 48, height: 48, borderRadius: 12,
                    background: kpi.bg, color: kpi.color,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 22, flexShrink: 0,
                  }}>
                    {kpi.icon}
                  </div>
                  <Statistic
                    title={<span style={{ color: '#6b7280', fontSize: 13 }}>{kpi.title}</span>}
                    value={kpi.value}
                    styles={{ content: { color: '#111827', fontSize: 28, fontWeight: 700 } }}
                  />
                </div>
              ) : (
                <Skeleton active paragraph={false} />
              )}
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {/* Bar chart — par région */}
        <Col xs={24} lg={14}>
          <Card
            title={<span style={{ fontWeight: 600 }}>{t('charts.byRegion')}</span>}
            style={{ borderRadius: 12, border: '1px solid #f3f4f6' }}
          >
            {stats?.parRegion && stats.parRegion.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={stats.parRegion} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <XAxis dataKey="region" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(v) => [`${v} ASCp`, t('charts.tooltipTotal')]}
                    contentStyle={{ borderRadius: 8, border: '1px solid #e5e7eb' }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {stats.parRegion.map((_, i) => (
                      <Cell key={i} fill={REGION_COLORS[i % REGION_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Skeleton active />
            )}
          </Card>
        </Col>

        {/* Taux activation */}
        <Col xs={24} lg={10}>
          <Card
            title={<span style={{ fontWeight: 600 }}>{t('charts.activationRate')}</span>}
            style={{ borderRadius: 12, border: '1px solid #f3f4f6', height: '100%' }}
          >
            {stats ? (
              <div style={{ padding: '8px 0' }}>
                {[
                  { label: t('charts.active'), value: stats.actifs, total: stats.total, color: '#059669' },
                  { label: t('charts.inactive'), value: stats.inactifs, total: stats.total, color: '#dc2626' },
                ].map((item) => {
                  const pct = stats.total > 0 ? Math.round((item.value / stats.total) * 100) : 0;
                  return (
                    <div key={item.label} style={{ marginBottom: 20 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontWeight: 500 }}>{item.label}</span>
                        <span style={{ color: item.color, fontWeight: 700 }}>
                          {item.value.toLocaleString()} ({pct}%)
                        </span>
                      </div>
                      <div style={{ background: '#f3f4f6', borderRadius: 8, height: 10, overflow: 'hidden' }}>
                        <div style={{
                          width: `${pct}%`, height: '100%',
                          background: item.color, borderRadius: 8,
                          transition: 'width 0.8s ease',
                        }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Skeleton active />
            )}
          </Card>
        </Col>
      </Row>

      {/* Recent agents */}
      <Card
        title={<span style={{ fontWeight: 600 }}>{t('table.title')}</span>}
        style={{ borderRadius: 12, border: '1px solid #f3f4f6' }}
      >
        <Table
          dataSource={page?.data ?? []}
          columns={columns}
          rowKey="id"
          loading={isLoading}
          pagination={false}
          size="small"
          scroll={{ x: 'max-content' }}
          style={{ fontSize: 13 }}
        />
      </Card>
    </div>
  );
}

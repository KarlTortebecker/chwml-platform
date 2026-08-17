import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Avatar, Dropdown, Typography, Tag, Drawer, Grid } from 'antd';
import {
  DashboardOutlined,
  TeamOutlined,
  UserOutlined,
  SafetyCertificateOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MenuOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../store/auth.store';

const { Sider, Header, Content } = Layout;
const { Text } = Typography;
const { useBreakpoint } = Grid;

const ROLE_COLOR: Record<string, string> = {
  ADMIN: 'red',
  SUPERVISEUR: 'blue',
  AGENT_SAISIE: 'green',
  LECTEUR: 'default',
};

export function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, logout } = useAuthStore();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const isAdmin = user?.roles.includes('ADMIN_NATIONAL') || user?.roles.includes('ADMIN');

  const menuItems = [
    { key: '/dashboard', icon: <DashboardOutlined />, label: 'Tableau de bord' },
    { key: '/agents', icon: <TeamOutlined />, label: 'Registre ASCp' },
    ...(isAdmin
      ? [{ key: '/utilisateurs', icon: <UserOutlined />, label: 'Utilisateurs' }]
      : []),
    ...(isAdmin
      ? [{
          key: '/admin/roles',
          icon: <SafetyCertificateOutlined />,
          label: 'Rôles & Permissions',
        }]
      : []),
  ];

  const userMenu = {
    items: [
      {
        key: 'logout',
        icon: <LogoutOutlined />,
        label: 'Se déconnecter',
        danger: true,
        onClick: () => { logout(); navigate('/login'); },
      },
    ],
  };

  const selectedKey = menuItems.find((m) => location.pathname.startsWith(m.key))?.key ?? '/dashboard';

  const siderStyle: React.CSSProperties = {
    background: '#0d4f3c',
    overflow: 'hidden',
  };

  const logoEl = (showText: boolean) => (
    <div style={{
      height: 64,
      display: 'flex',
      alignItems: 'center',
      padding: showText ? '0 24px' : '0 20px',
      gap: 10,
      borderBottom: '1px solid rgba(255,255,255,0.1)',
    }}>
      <div style={{
        width: 32, height: 32, background: 'rgba(255,255,255,0.15)',
        borderRadius: 8, display: 'flex', alignItems: 'center',
        justifyContent: 'center', fontSize: 18, flexShrink: 0,
      }}>🏥</div>
      {showText && (
        <span style={{ color: '#fff', fontWeight: 700, fontSize: 16, whiteSpace: 'nowrap' }}>
          CHWML
        </span>
      )}
    </div>
  );

  const menuEl = (
    <Menu
      mode="inline"
      selectedKeys={[selectedKey]}
      items={menuItems}
      onClick={({ key }) => {
        navigate(key);
        if (isMobile) setDrawerOpen(false);
      }}
      style={{ background: 'transparent', border: 'none', marginTop: 8 }}
      theme="dark"
    />
  );

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {/* ── Desktop Sider ── */}
      {!isMobile && (
        <Sider
          collapsed={collapsed}
          width={240}
          collapsedWidth={64}
          style={{
            ...siderStyle,
            position: 'fixed',
            height: '100vh',
            left: 0, top: 0, bottom: 0,
            zIndex: 100,
            boxShadow: '2px 0 8px rgba(0,0,0,0.15)',
          }}
        >
          {logoEl(!collapsed)}
          {menuEl}
        </Sider>
      )}

      {/* ── Mobile Drawer ── */}
      {isMobile && (
        <Drawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          placement="left"
          width={240}
          styles={{
            body: { padding: 0, background: '#0d4f3c' },
            header: { display: 'none' },
            wrapper: { boxShadow: '4px 0 12px rgba(0,0,0,0.25)' },
          }}
        >
          {logoEl(true)}
          {menuEl}
        </Drawer>
      )}

      {/* ── Main layout ── */}
      <Layout style={{
        marginLeft: isMobile ? 0 : (collapsed ? 64 : 240),
        transition: 'margin 0.2s',
      }}>
        <Header style={{
          background: '#fff',
          padding: isMobile ? '0 16px' : '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid #f3f4f6',
          position: 'sticky',
          top: 0,
          zIndex: 99,
          height: 64,
        }}>
          <div
            onClick={() => isMobile ? setDrawerOpen(true) : setCollapsed(!collapsed)}
            style={{ cursor: 'pointer', fontSize: 20, color: '#6b7280', padding: '4px 8px' }}
          >
            {isMobile
              ? <MenuOutlined />
              : collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />
            }
          </div>

          <Dropdown menu={userMenu} placement="bottomRight">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
              <Avatar style={{ background: '#0d4f3c', fontWeight: 700, flexShrink: 0 }}>
                {user?.prenom?.[0]}{user?.nom?.[0]}
              </Avatar>
              {!isMobile && (
                <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.3 }}>
                  <Text strong style={{ fontSize: 13 }}>{user?.prenom} {user?.nom}</Text>
                  <div>
                    {user?.roles.map((r) => (
                      <Tag key={r} color={ROLE_COLOR[r]} style={{ fontSize: 10, padding: '0 4px', margin: 0 }}>
                        {r}
                      </Tag>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Dropdown>
        </Header>

        <Content style={{
          padding: isMobile ? '12px' : '24px',
          background: '#f9fafb',
          minHeight: 'calc(100vh - 64px)',
        }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}

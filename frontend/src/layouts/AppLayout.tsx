import { useEffect, useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Avatar, Badge, Dropdown, Typography, Tag, Drawer, Grid } from 'antd';
import type { MenuProps } from 'antd';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import {
  DashboardOutlined,
  TeamOutlined,
  UserOutlined,
  SafetyCertificateOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MenuOutlined,
  FileSearchOutlined,
  FileSyncOutlined,
  EnvironmentOutlined,
  AppstoreOutlined,
  AuditOutlined,
  UsergroupDeleteOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../store/auth.store';
import { api } from '../lib/api';
import { BRAND } from '../theme/brand';
import { CsuLogo, MinsanteLogo, TricoloreBar } from '../components/BrandLogos';

const { Sider, Header, Content } = Layout;
const { Text } = Typography;
const { useBreakpoint } = Grid;

const ROLE_COLOR: Record<string, string> = {
  ADMIN: 'red',
  SUPERVISEUR: 'blue',
  AGENT_SAISIE: 'green',
  LECTEUR: 'default',
};

/** Une entrée de menu telle que renvoyée par GET /acces/menu (MenuNode). */
interface MenuNode {
  code: string;
  libelle: string;
  icone: string | null;
  route: string | null;
  enfants: MenuNode[];
}

/**
 * Correspondance code d'icône (catalogue backend) → composant Ant Design.
 * Un code inconnu retombe sur une icône générique plutôt que de casser le
 * rendu du menu.
 */
const ICONES: Record<string, React.ReactNode> = {
  dashboard: <DashboardOutlined />,
  team: <TeamOutlined />,
  user: <UserOutlined />,
  'safety-certificate': <SafetyCertificateOutlined />,
  'file-search': <FileSearchOutlined />,
  'file-sync': <FileSyncOutlined />,
  environment: <EnvironmentOutlined />,
  audit: <AuditOutlined />,
  'usergroup-delete': <UsergroupDeleteOutlined />,
  'bar-chart': <BarChartOutlined />,
};

const iconeDe = (code: string | null) =>
  (code && ICONES[code]) || <AppstoreOutlined />;

/**
 * Menu de repli si `GET /acces/menu` est indisponible (API coupée, session
 * ouverte avant le sprint 2) : l'utilisateur garde l'accès aux deux écrans
 * cœur du registre plutôt que de se retrouver devant une barre vide.
 */
const MENU_REPLI: MenuNode[] = [
  { code: 'DASHBOARD', libelle: 'Tableau de bord', icone: 'dashboard', route: '/dashboard', enfants: [] },
  { code: 'REGISTRE', libelle: 'Liste ASCp', icone: 'team', route: '/agents', enfants: [] },
];

export function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation('layout');
  const { user, logout, hasPermission } = useAuthStore();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  // Menu construit côté serveur à partir des permissions effectives
  // (GET /acces/menu, sprint S2) : le frontend n'a plus à dupliquer la matrice
  // RBAC, et une permission ajoutée en base apparaît sans redéploiement.
  const [noeuds, setNoeuds] = useState<MenuNode[]>(MENU_REPLI);
  const [demandesEnAttente, setDemandesEnAttente] = useState(0);

  useEffect(() => {
    api
      .get<MenuNode[]>('/acces/menu')
      .then(({ data }) => { if (data?.length) setNoeuds(data); })
      .catch(() => setNoeuds(MENU_REPLI));
  }, []);

  // Badge des demandes à examiner (§10 — Workflow). Silencieux si l'utilisateur
  // n'a pas DEMANDE_READ : l'appel serait refusé et le badge n'a pas de sens.
  useEffect(() => {
    if (!hasPermission('DEMANDE_READ')) return;
    api
      .get<{ count: number }>('/gouvernance/demandes/en-attente/count')
      .then(({ data }) => setDemandesEnAttente(data.count ?? 0))
      .catch(() => setDemandesEnAttente(0));
  }, [hasPermission, location.pathname]);

  // Le libellé vient du backend (GET /acces/menu, données seedées en français).
  // On préfère la traduction locale par code de menu quand elle existe, et on
  // retombe sur le libelle serveur pour un code pas encore traduit.
  const libelleTraduit = (noeud: MenuNode) => t(`menu.${noeud.code}`, noeud.libelle);

  const versItem = (noeud: MenuNode): NonNullable<MenuProps['items']>[number] => ({
    key: noeud.route ?? noeud.code,
    icon: iconeDe(noeud.icone),
    label:
      noeud.route === '/demandes' && demandesEnAttente > 0 ? (
        // Le libellé français ("Demandes de modification") est plus long que
        // l'anglais ("Change requests") : sans ce flex, le badge se fait
        // couper par la troncature CSS du menu (overflow/ellipsis) en même
        // temps que le texte, au lieu de rester visible après le "…".
        <span style={{ display: 'flex', alignItems: 'center', minWidth: 0 }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
            {libelleTraduit(noeud)}
          </span>
          <Badge
            count={demandesEnAttente}
            size="small"
            style={{ backgroundColor: BRAND.jaune, color: BRAND.encre, marginLeft: 6, flexShrink: 0 }}
          />
        </span>
      ) : (
        libelleTraduit(noeud)
      ),
    children: noeud.enfants?.length ? noeud.enfants.map(versItem) : undefined,
  });

  const menuItems = noeuds.map(versItem);

  /** Toutes les routes du menu, y compris les sous-niveaux, pour la sélection. */
  const routes = (function collecter(liste: MenuNode[]): string[] {
    return liste.flatMap((n) => [
      ...(n.route ? [n.route] : []),
      ...collecter(n.enfants ?? []),
    ]);
  })(noeuds);

  const userMenu = {
    items: [
      {
        key: 'logout',
        icon: <LogoutOutlined />,
        label: t('logout'),
        danger: true,
        onClick: () => { logout(); navigate('/login'); },
      },
    ],
  };

  // La route la plus longue qui préfixe l'URL courante : sans cela
  // /admin/localites serait surligné par une entrée /admin plus courte.
  const selectedKey =
    routes
      .filter((r) => location.pathname.startsWith(r))
      .sort((a, b) => b.length - a.length)[0] ?? '/dashboard';

  const siderStyle: React.CSSProperties = {
    background: BRAND.vertFonce,
    overflow: 'hidden',
  };

  const logoEl = (showText: boolean) => (
    <div>
      <TricoloreBar />
      <div style={{
        height: 76,
        display: 'flex',
        alignItems: 'center',
        padding: showText ? '0 16px' : '0 10px',
        justifyContent: 'center',
        gap: 10,
        borderBottom: '1px solid rgba(255,255,255,0.1)',
      }}>
        <div style={{
          background: '#fff', borderRadius: 10, padding: 4,
          display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0,
        }}>
          <MinsanteLogo size={showText ? 46 : 30} />
          <CsuLogo size={showText ? 46 : 30} small />
        </div>
      </div>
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
            body: { padding: 0, background: BRAND.vertFonce },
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

          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <LanguageSwitcher />
            <Dropdown menu={userMenu} placement="bottomRight">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <Avatar style={{ background: BRAND.vert, fontWeight: 700, flexShrink: 0 }}>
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
          </div>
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

import { useEffect, useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, Avatar, Badge, Dropdown, Typography, Tag, Drawer, Grid, Modal } from 'antd';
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
  UploadOutlined,
  FormOutlined,
  PlusCircleOutlined,
  CloudSyncOutlined,
  GlobalOutlined,
  ReadOutlined,
  CustomerServiceOutlined,
} from '@ant-design/icons';
import { useFormulaire } from '../store/formulaire.store';
import { useAuthStore } from '../store/auth.store';
import { api } from '../lib/api';
import { BRAND } from '../theme/brand';
import {
  LogoMinsante,
  LogoSanteCommunautaire,
  TricoloreBar,
} from '../components/BrandLogos';
import { BarreConnexion, BandeauxGlobaux } from '../components/BarreConnexion';
import { useOperations } from '../offline/outbox';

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
  global: <GlobalOutlined />,
  upload: <UploadOutlined />,
  form: <FormOutlined />,
  read: <ReadOutlined />,
  'customer-service': <CustomerServiceOutlined />,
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
  { code: 'REGISTRE', libelle: 'Registre ASCp', icone: 'team', route: '/agents', enfants: [] },
];

export function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useTranslation('layout');
  const { user, logout, hasPermission } = useAuthStore();
  // Tablette : le menu déplié (240 px) mange le tiers d'un écran de 768 px, on le replie d'emblée.
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 1200);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const { t: tSync } = useTranslation('sync');
  const enAttente = useOperations(user?.id).length;

  // Menu construit côté serveur à partir des permissions effectives
  // (GET /acces/menu, sprint S2) : le frontend n'a plus à dupliquer la matrice
  // RBAC, et une permission ajoutée en base apparaît sans redéploiement.
  const [noeuds, setNoeuds] = useState<MenuNode[]>(MENU_REPLI);
  const [demandesEnAttente, setDemandesEnAttente] = useState(0);

  // Champs ajoutés au formulaire par l'administrateur : la saisie et la fiche en ont besoin.
  const chargerFormulaire = useFormulaire((e) => e.charger);
  useEffect(() => { void chargerFormulaire(); }, [chargerFormulaire]);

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
            style={{ backgroundColor: BRAND.primaire, color: BRAND.encre, marginLeft: 6, flexShrink: 0 }}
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
        onClick: () => {
          const sortir = () => { logout(); navigate('/login'); };
          if (!enAttente) return sortir();
          Modal.confirm({
            title: tSync('logoutPending.title', { count: enAttente }),
            content: tSync('logoutPending.content'),
            okText: tSync('logoutPending.ok'),
            cancelText: tSync('logoutPending.cancel'),
            onOk: sortir,
          });
        },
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
    background: BRAND.creme,
    borderRight: `1px solid ${BRAND.filet}`,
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
        borderBottom: `1px solid ${BRAND.filet}`,
      }}>
        {/* Réunion du 09/10/2026 : le logo du ministère en haut, celui des mains en bas. */}
        <LogoMinsante size={showText ? 56 : 38} />
      </div>
    </div>
  );

  const ministereEl = (
    <div style={{ padding: 12, display: 'flex', justifyContent: 'center', flexShrink: 0 }}>
      <LogoSanteCommunautaire size={64} small />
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
      theme="light"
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
            boxShadow: 'none',
          }}
        >
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            {logoEl(!collapsed)}
            <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>{menuEl}</div>
            {!collapsed && ministereEl}
          </div>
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
            body: { padding: 0, background: BRAND.creme },
            header: { display: 'none' },
            wrapper: { boxShadow: '4px 0 12px rgba(0,0,0,0.25)' },
          }}
        >
          <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            {logoEl(true)}
            <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>{menuEl}</div>
            {ministereEl}
          </div>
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
            <BarreConnexion compact={isMobile} />
            <LanguageSwitcher />
            <Dropdown menu={userMenu} placement="bottomRight">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
                <Avatar style={{ background: BRAND.primaire, color: BRAND.encre, fontWeight: 700, flexShrink: 0 }}>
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

        <BandeauxGlobaux />

        <Content style={{
          padding: isMobile ? '12px' : '24px',
          // Place pour la barre de navigation fixe du bas, encoche comprise.
          paddingBottom: isMobile ? 'calc(76px + env(safe-area-inset-bottom))' : 24,
          background: '#f9fafb',
          minHeight: 'calc(100vh - 64px)',
        }}>
          <Outlet />
        </Content>

        {isMobile && (
          <nav
            aria-label="Navigation principale"
            style={{
              position: 'fixed', left: 0, right: 0, bottom: 0, zIndex: 100,
              display: 'flex', background: '#fff', borderTop: '1px solid #e5e7eb',
              paddingBottom: 'env(safe-area-inset-bottom)',
            }}
          >
            {[
              { cle: '/dashboard', icone: <DashboardOutlined />, libelle: tSync('nav.dashboard') },
              { cle: '/agents', icone: <TeamOutlined />, libelle: tSync('nav.list') },
              ...(hasPermission('ASCP_CREATE')
                ? [{ cle: '/agents/new', icone: <PlusCircleOutlined />, libelle: tSync('nav.new') }]
                : []),
              { cle: '/synchronisation', icone: <CloudSyncOutlined />, libelle: tSync('nav.sync'), pastille: enAttente },
            ].map((item) => {
              const actif = item.cle === '/agents'
                ? location.pathname === '/agents' || /^\/agents\/(?!new)/.test(location.pathname)
                : location.pathname === item.cle;
              return (
                <button
                  key={item.cle}
                  onClick={() => navigate(item.cle)}
                  style={{
                    flex: 1, minHeight: 56, border: 'none', background: 'transparent', cursor: 'pointer',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    gap: 2, fontSize: 11, color: actif ? BRAND.primaire : '#6b7280', fontWeight: actif ? 700 : 500,
                  }}
                >
                  <Badge count={item.pastille ?? 0} size="small" color="#d97706" offset={[6, 0]}>
                    <span style={{ fontSize: 22, color: 'inherit', lineHeight: 1 }}>{item.icone}</span>
                  </Badge>
                  {item.libelle}
                </button>
              );
            })}
          </nav>
        )}
      </Layout>
    </Layout>
  );
}

import { useEffect, useState, useCallback } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  Select,
  Switch,
  Drawer,
  Checkbox,
  Badge,
  Popconfirm,
  Space,
  Typography,
  Tag,
  message,
  Grid,
  Divider,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { api } from '../lib/api';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

// ─── Types ──────────────────────────────────────────────────────────────────

type TypePerimetre =
  | 'NATIONAL'
  | 'REGION'
  | 'DISTRICT'
  | 'AIRE_SANTE'
  | 'FOSA'
  | 'CONFIGURABLE';

interface Role {
  id: string;
  code: string;
  libelle: string;
  typePerimetre: TypePerimetre;
  masquageChampsSensibles: boolean;
  description: string | null;
}

interface Permission {
  id: string;
  code: string;
  ressource: string;
  action: string;
  description: string | null;
}

interface RolePermission {
  id: string;
  permissionId: string;
  permission: Permission;
}

type RoleFormValues = {
  code: string;
  libelle: string;
  typePerimetre: TypePerimetre;
  description?: string;
  masquageChampsSensibles?: boolean;
};

// ─── Constantes UI ───────────────────────────────────────────────────────────

const TYPE_PERIMETRE_OPTIONS: { value: TypePerimetre; label: string }[] = [
  { value: 'NATIONAL', label: 'National' },
  { value: 'REGION', label: 'Région' },
  { value: 'DISTRICT', label: 'District' },
  { value: 'AIRE_SANTE', label: 'Aire de santé' },
  { value: 'FOSA', label: 'FOSA' },
  { value: 'CONFIGURABLE', label: 'Configurable (partenaire)' },
];

const PERIMETRE_COLOR: Record<TypePerimetre, string> = {
  NATIONAL: 'purple',
  REGION: 'blue',
  DISTRICT: 'cyan',
  AIRE_SANTE: 'green',
  FOSA: 'orange',
  CONFIGURABLE: 'default',
};

// ─── Composant principal ──────────────────────────────────────────────────────

export function RolesAdminPage() {
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const [roles, setRoles] = useState<Role[]>([]);
  const [allPermissions, setAllPermissions] = useState<Permission[]>([]);
  const [loadingRoles, setLoadingRoles] = useState(false);

  // Modal création / édition
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [form] = Form.useForm<RoleFormValues>();

  // Drawer permissions
  const [drawerRole, setDrawerRole] = useState<Role | null>(null);
  const [rolePermissions, setRolePermissions] = useState<RolePermission[]>([]);
  const [checkedPermIds, setCheckedPermIds] = useState<Set<string>>(new Set());
  const [originalPermIds, setOriginalPermIds] = useState<Set<string>>(new Set());
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [savingPerms, setSavingPerms] = useState(false);

  // ── Chargement ────────────────────────────────────────────────────────────

  const chargerRoles = useCallback(async () => {
    setLoadingRoles(true);
    try {
      const { data } = await api.get<Role[]>('/acces/roles');
      setRoles(data);
    } catch {
      message.error('Impossible de charger les rôles');
    } finally {
      setLoadingRoles(false);
    }
  }, []);

  const chargerPermissions = useCallback(async () => {
    try {
      const { data } = await api.get<Permission[]>('/acces/permissions');
      setAllPermissions(data);
    } catch {
      message.error('Impossible de charger les permissions');
    }
  }, []);

  useEffect(() => {
    chargerRoles();
    chargerPermissions();
  }, [chargerRoles, chargerPermissions]);

  // ── Modal création / édition ──────────────────────────────────────────────

  function ouvrirCreation() {
    setEditingRole(null);
    form.resetFields();
    form.setFieldsValue({ masquageChampsSensibles: false });
    setModalOpen(true);
  }

  function ouvrirEdition(role: Role) {
    setEditingRole(role);
    form.setFieldsValue({
      code: role.code,
      libelle: role.libelle,
      typePerimetre: role.typePerimetre,
      description: role.description ?? undefined,
      masquageChampsSensibles: role.masquageChampsSensibles,
    });
    setModalOpen(true);
  }

  async function soumettreForme() {
    const values = await form.validateFields();
    setModalLoading(true);
    try {
      if (editingRole) {
        await api.patch(`/acces/roles/${editingRole.id}`, values);
        message.success('Rôle modifié');
      } else {
        await api.post('/acces/roles', values);
        message.success('Rôle créé');
      }
      setModalOpen(false);
      chargerRoles();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Une erreur est survenue';
      message.error(msg);
    } finally {
      setModalLoading(false);
    }
  }

  async function supprimerRole(role: Role) {
    try {
      await api.delete(`/acces/roles/${role.id}`);
      message.success('Rôle supprimé');
      chargerRoles();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
        'Impossible de supprimer ce rôle';
      message.error(msg);
    }
  }

  // ── Drawer permissions ────────────────────────────────────────────────────

  async function ouvrirDrawerPermissions(role: Role) {
    setDrawerRole(role);
    setDrawerLoading(true);
    try {
      const { data } = await api.get<RolePermission[]>(`/acces/roles/${role.id}/permissions`);
      setRolePermissions(data);
      const ids = new Set(data.map((rp) => rp.permissionId));
      setCheckedPermIds(new Set(ids));
      setOriginalPermIds(new Set(ids));
    } catch {
      message.error('Impossible de charger les permissions du rôle');
    } finally {
      setDrawerLoading(false);
    }
  }

  function fermerDrawer() {
    setDrawerRole(null);
    setRolePermissions([]);
    setCheckedPermIds(new Set());
    setOriginalPermIds(new Set());
  }

  function togglePermission(permId: string, checked: boolean) {
    setCheckedPermIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(permId);
      else next.delete(permId);
      return next;
    });
  }

  async function sauvegarderPermissions() {
    if (!drawerRole) return;
    setSavingPerms(true);

    const toAdd = [...checkedPermIds].filter((id) => !originalPermIds.has(id));
    const toRemove = [...originalPermIds].filter((id) => !checkedPermIds.has(id));

    try {
      await Promise.all([
        ...toAdd.map((permissionId) =>
          api.post(`/acces/roles/${drawerRole.id}/permissions`, { permissionId }),
        ),
        ...toRemove.map((permId) =>
          api.delete(`/acces/roles/${drawerRole.id}/permissions/${permId}`),
        ),
      ]);
      message.success('Permissions mises à jour');
      setOriginalPermIds(new Set(checkedPermIds));
      // Recharger pour mettre à jour le badge dans le tableau
      chargerRoles();
    } catch {
      message.error('Erreur lors de la mise à jour des permissions');
    } finally {
      setSavingPerms(false);
    }
  }

  // ── Permissions groupées par ressource ────────────────────────────────────

  const permissionsParRessource = allPermissions.reduce<Record<string, Permission[]>>(
    (acc, p) => {
      (acc[p.ressource] = acc[p.ressource] ?? []).push(p);
      return acc;
    },
    {},
  );

  // ── Colonnes du tableau ───────────────────────────────────────────────────

  const columns = [
    {
      title: 'Nom',
      dataIndex: 'libelle',
      key: 'libelle',
      render: (v: string) => <Text strong>{v}</Text>,
    },
    {
      title: 'Code',
      dataIndex: 'code',
      key: 'code',
      render: (v: string) => <Text code style={{ fontSize: 12 }}>{v}</Text>,
      responsive: ['md'] as ('md')[],
    },
    {
      title: 'Périmètre',
      dataIndex: 'typePerimetre',
      key: 'typePerimetre',
      render: (v: TypePerimetre) => (
        <Tag color={PERIMETRE_COLOR[v]}>{v}</Tag>
      ),
      responsive: ['sm'] as ('sm')[],
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      render: (v: string | null) => (
        <Text type="secondary" style={{ fontSize: 12 }}>{v ?? '—'}</Text>
      ),
      responsive: ['lg'] as ('lg')[],
    },
    {
      title: 'Permissions',
      key: 'permissions',
      render: (_: unknown, role: Role) => (
        <Badge
          count={rolePermissions.length > 0 && drawerRole?.id === role.id
            ? originalPermIds.size
            : undefined}
          showZero={false}
          style={{ backgroundColor: '#0d4f3c' }}
        >
          <Button
            size="small"
            icon={<SafetyCertificateOutlined />}
            onClick={() => ouvrirDrawerPermissions(role)}
          >
            {isMobile ? '' : 'Permissions'}
          </Button>
        </Badge>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_: unknown, role: Role) => (
        <Space size="small">
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => ouvrirEdition(role)}
          >
            {isMobile ? '' : 'Modifier'}
          </Button>
          <Popconfirm
            title="Supprimer ce rôle ?"
            description="Cette action est irréversible si aucun utilisateur ne l'utilise."
            onConfirm={() => supprimerRole(role)}
            okText="Supprimer"
            okButtonProps={{ danger: true }}
            cancelText="Annuler"
          >
            <Button size="small" danger icon={<DeleteOutlined />}>
              {isMobile ? '' : 'Supprimer'}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // ── Rendu ─────────────────────────────────────────────────────────────────

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      {/* En-tête */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: isMobile ? 'flex-start' : 'center',
          flexDirection: isMobile ? 'column' : 'row',
          gap: 12,
          marginBottom: 24,
        }}
      >
        <Title level={4} style={{ margin: 0, color: '#0d4f3c' }}>
          Gestion des rôles &amp; permissions
        </Title>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={ouvrirCreation}
          style={{ background: '#0d4f3c', borderColor: '#0d4f3c' }}
        >
          Nouveau rôle
        </Button>
      </div>

      {/* Tableau */}
      <Table<Role>
        dataSource={roles}
        columns={columns}
        rowKey="id"
        loading={loadingRoles}
        size="middle"
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
        scroll={{ x: 600 }}
      />

      {/* ── Modal création / édition ── */}
      <Modal
        title={editingRole ? 'Modifier le rôle' : 'Nouveau rôle'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={soumettreForme}
        okText={editingRole ? 'Enregistrer' : 'Créer'}
        cancelText="Annuler"
        confirmLoading={modalLoading}
        okButtonProps={{ style: { background: '#0d4f3c', borderColor: '#0d4f3c' } }}
        destroyOnClose
      >
        <Form form={form} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="libelle"
            label="Libellé"
            rules={[{ required: true, message: 'Le libellé est requis' }]}
          >
            <Input maxLength={200} placeholder="Ex : Point focal régional" />
          </Form.Item>

          <Form.Item
            name="code"
            label="Code"
            rules={[{ required: true, message: 'Le code est requis' }]}
            tooltip="Identifiant unique du rôle, en majuscules (ex. POINT_FOCAL_REGIONAL)"
          >
            <Input
              maxLength={100}
              placeholder="EX_CODE_ROLE"
              disabled={!!editingRole}
              style={{ fontFamily: 'monospace' }}
            />
          </Form.Item>

          <Form.Item
            name="typePerimetre"
            label="Type de périmètre"
            rules={[{ required: true, message: 'Le périmètre est requis' }]}
          >
            <Select options={TYPE_PERIMETRE_OPTIONS} placeholder="Sélectionner…" />
          </Form.Item>

          <Form.Item name="description" label="Description">
            <Input.TextArea
              rows={3}
              maxLength={500}
              showCount
              placeholder="Description optionnelle du rôle"
            />
          </Form.Item>

          <Form.Item
            name="masquageChampsSensibles"
            label="Masquage des champs sensibles"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Drawer permissions ── */}
      <Drawer
        title={
          drawerRole ? (
            <span>
              Permissions — <Text code>{drawerRole.libelle}</Text>
            </span>
          ) : (
            'Permissions'
          )
        }
        open={!!drawerRole}
        onClose={fermerDrawer}
        width={isMobile ? '100%' : 480}
        footer={
          <div style={{ textAlign: 'right' }}>
            <Button onClick={fermerDrawer} style={{ marginRight: 8 }}>
              Annuler
            </Button>
            <Button
              type="primary"
              loading={savingPerms}
              onClick={sauvegarderPermissions}
              style={{ background: '#0d4f3c', borderColor: '#0d4f3c' }}
            >
              Sauvegarder
            </Button>
          </div>
        }
      >
        {drawerLoading ? (
          <div style={{ textAlign: 'center', padding: 40 }}>Chargement…</div>
        ) : (
          Object.entries(permissionsParRessource).map(([ressource, perms]) => (
            <div key={ressource}>
              {/* antd 6 : `orientation` vaut horizontal/vertical, le placement
                  du titre passe désormais par `titlePlacement`. */}
              <Divider titlePlacement="start" style={{ fontSize: 13, color: '#6b7280' }}>
                {ressource}
              </Divider>
              {perms.map((p) => (
                <div key={p.id} style={{ marginBottom: 8 }}>
                  <Checkbox
                    checked={checkedPermIds.has(p.id)}
                    onChange={(e) => togglePermission(p.id, e.target.checked)}
                  >
                    <Text code style={{ fontSize: 12 }}>{p.code}</Text>
                    {p.description && (
                      <Text type="secondary" style={{ fontSize: 12, marginLeft: 6 }}>
                        — {p.description}
                      </Text>
                    )}
                  </Checkbox>
                </div>
              ))}
            </div>
          ))
        )}
      </Drawer>
    </div>
  );
}

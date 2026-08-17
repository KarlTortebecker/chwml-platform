import { useEffect, useState } from 'react';
import {
  Button, Tag, Space, Typography, Popconfirm,
  Modal, Form, Input, Select, message, Badge, Drawer,
  List, Divider, Empty, Row, Col, Alert, Avatar, Tooltip, Grid, Radio,
} from 'antd';
import { FileExcelOutlined, PrinterOutlined } from '@ant-design/icons';
import { exportToExcel, printTable } from '../utils/exportHelpers';
import type { ExportColumn } from '../components/DataTable';

const { useBreakpoint } = Grid;
import { DataTable } from '../components/DataTable';
import {
  UserAddOutlined, EditOutlined, LockOutlined,
  StopOutlined, CheckCircleOutlined, TeamOutlined,
  DeleteOutlined, PlusOutlined, MailOutlined,
  UserOutlined, KeyOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useUsersStore, type ManagedUser } from '../store/users.store';
import { useAuthStore } from '../store/auth.store';
import { api } from '../lib/api';

const { Title, Text } = Typography;

const ROLE_COLORS: Record<string, string> = {
  ADMIN_NATIONAL: 'red',
  POINT_FOCAL_REGIONAL: 'blue',
  EQUIPE_CADRE_DISTRICT: 'cyan',
  RESPONSABLE_FOSA: 'green',
  PARTENAIRE_TECHNIQUE: 'orange',
  UNITE_SIS_AUDIT: 'purple',
};

const AVATAR_PALETTE = [
  '#534AB7', '#0F6E56', '#993C1D', '#993556', '#185FA5', '#3B6D11', '#854F0B',
];

function avatarColor(name: string) {
  return AVATAR_PALETTE[(name.charCodeAt(0) ?? 0) % AVATAR_PALETTE.length];
}

function initials(prenom: string, nom: string) {
  return `${(prenom[0] ?? '').toUpperCase()}${(nom[0] ?? '').toUpperCase()}`;
}

interface RoleOption { id: string; code: string; libelle: string; }

export function UsersListPage() {
  const {
    users, isLoading, fetchUsers, createUser, updateUser,
    resetPassword, desactiverUser, activerUser, assignerRole, revoquerRole,
  } = useUsersStore();
  const { user: currentUser, hasRole } = useAuthStore();
  const canWrite = hasRole('ADMIN_NATIONAL');
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const [exportOpen, setExportOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<'excel' | 'print'>('excel');

  const USER_EXPORT_COLUMNS: ExportColumn<ManagedUser>[] = [
    { label: 'Prénom',   value: (r) => r.prenom },
    { label: 'Nom',      value: (r) => r.nom },
    { label: 'Email',    value: (r) => r.email },
    { label: 'Rôle(s)', value: (r) => (r.roles ?? []).map((ro) => ro.libelle).join(', ') },
    { label: 'Statut',   value: (r) => r.actif ? 'Actif' : 'Inactif' },
    { label: 'Créé le',  value: (r) => new Date(r.createdAt).toLocaleDateString('fr-FR') },
  ];

  const handleUserExport = () => {
    if (exportFormat === 'excel') {
      exportToExcel(users, USER_EXPORT_COLUMNS, 'utilisateurs');
    } else {
      printTable(users, USER_EXPORT_COLUMNS, 'Gestion des utilisateurs', 'Comptes et rôles');
    }
    setExportOpen(false);
  };

  const [roleOptions, setRoleOptions] = useState<RoleOption[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ManagedUser | null>(null);
  const [resetTarget, setResetTarget] = useState<ManagedUser | null>(null);
  const [rolesTarget, setRolesTarget] = useState<ManagedUser | null>(null);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [resetForm] = Form.useForm();
  const [addRoleForm] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [addRoleSubmitting, setAddRoleSubmitting] = useState(false);

  useEffect(() => {
    fetchUsers();
    api.get<RoleOption[]>('/acces/roles').then(({ data }) => setRoleOptions(data)).catch(() => {});
  }, [fetchUsers]);

  const rolesTargetLive = rolesTarget
    ? (users.find((u) => u.id === rolesTarget.id) ?? rolesTarget)
    : null;

  const handleCreate = async () => {
    try {
      const values = await createForm.validateFields();
      setSubmitting(true);
      await createUser(values);
      message.success('Utilisateur créé avec succès');
      setCreateOpen(false);
      createForm.resetFields();
      fetchUsers();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      if (err?.response?.data?.message) message.error(err.response.data.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (!editTarget) return;
    try {
      const values = await editForm.validateFields();
      setSubmitting(true);
      await updateUser(editTarget.id, values);
      message.success('Profil mis à jour');
      setEditTarget(null);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      if (err?.response?.data?.message) message.error(err.response.data.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async () => {
    if (!resetTarget) return;
    try {
      const values = await resetForm.validateFields();
      setSubmitting(true);
      await resetPassword(resetTarget.id, values.newPassword);
      message.success('Mot de passe réinitialisé');
      setResetTarget(null);
      resetForm.resetFields();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      if (err?.response?.data?.message) message.error(err.response.data.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddRole = async () => {
    if (!rolesTargetLive) return;
    try {
      const values = await addRoleForm.validateFields();
      setAddRoleSubmitting(true);
      await assignerRole({ userId: rolesTargetLive.id, ...values });
      message.success('Rôle assigné');
      addRoleForm.resetFields();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { message?: string } } };
      if (err?.response?.data?.message) message.error(err.response.data.message);
    } finally {
      setAddRoleSubmitting(false);
    }
  };

  const handleRevoquerRole = async (assignmentId: string, userId: string) => {
    try {
      await revoquerRole(assignmentId, userId);
      message.success('Rôle révoqué');
    } catch {
      message.error('Erreur lors de la révocation');
    }
  };

  const columns: ColumnsType<ManagedUser> = [
    {
      title: 'Utilisateur',
      key: 'utilisateur',
      width: 240,
      render: (_, r) => (
        <Space size={12}>
          <Avatar
            size={36}
            style={{ backgroundColor: avatarColor(r.nom), flexShrink: 0, fontWeight: 600, fontSize: 13 }}
          >
            {initials(r.prenom, r.nom)}
          </Avatar>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 500, fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap' }}>
              {r.prenom} {r.nom}
            </div>
            <div style={{ fontSize: 12, color: '#888', lineHeight: '18px', whiteSpace: 'nowrap' }}>
              {r.email}
            </div>
          </div>
        </Space>
      ),
      sorter: (a, b) => a.nom.localeCompare(b.nom),
    },
    {
      title: 'Rôle(s)',
      key: 'roles',
      render: (_, r) => {
        const roles = r.roles ?? [];
        if (roles.length === 0) return <Text type="secondary" style={{ fontSize: 12 }}>Aucun rôle</Text>;
        return (
          <Space size={4} wrap>
            {roles.map((role) => (
              <Tag
                key={role.assignmentId}
                color={ROLE_COLORS[role.code] ?? 'default'}
                style={{ fontSize: 11, lineHeight: '20px', margin: 0 }}
              >
                {role.libelle}
              </Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: 'Statut',
      key: 'actif',
      width: 100,
      render: (_, r) =>
        r.actif
          ? <Badge status="success" text={<span style={{ fontSize: 13 }}>Actif</span>} />
          : <Badge status="default" text={<span style={{ fontSize: 13, color: '#aaa' }}>Inactif</span>} />,
      filters: [{ text: 'Actif', value: true }, { text: 'Inactif', value: false }],
      onFilter: (value, r) => r.actif === value,
    },
    {
      title: 'Créé le',
      dataIndex: 'createdAt',
      width: 110,
      render: (v) => (
        <span style={{ fontSize: 13, color: '#888' }}>
          {new Date(v).toLocaleDateString('fr-FR')}
        </span>
      ),
      sorter: (a, b) => a.createdAt.localeCompare(b.createdAt),
    },
    {
      title: '',
      key: 'actions',
      width: 120,
      render: (_, r) => {
        const isSelf = r.id === currentUser?.id;
        if (!canWrite) return null;
        return (
          <Space size={4}>
            <Tooltip title="Modifier le profil">
              <Button
                size="small"
                type="text"
                icon={<EditOutlined />}
                onClick={() => {
                  setEditTarget(r);
                  editForm.setFieldsValue({ email: r.email, nom: r.nom, prenom: r.prenom });
                }}
              />
            </Tooltip>
            <Tooltip title="Gérer les rôles">
              <Button
                size="small"
                type="text"
                icon={<TeamOutlined />}
                onClick={() => setRolesTarget(r)}
              />
            </Tooltip>
            {!isSelf && (
              <Tooltip title="Réinitialiser le mot de passe">
                <Button
                  size="small"
                  type="text"
                  icon={<LockOutlined />}
                  onClick={() => setResetTarget(r)}
                />
              </Tooltip>
            )}
            {!isSelf && (
              r.actif ? (
                <Popconfirm
                  title={`Désactiver ${r.prenom} ${r.nom} ?`}
                  description="Le compte ne pourra plus se connecter."
                  okText="Désactiver"
                  cancelText="Annuler"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => desactiverUser(r.id).then(() => message.success('Compte désactivé'))}
                >
                  <Tooltip title="Désactiver">
                    <Button size="small" type="text" danger icon={<StopOutlined />} />
                  </Tooltip>
                </Popconfirm>
              ) : (
                <Popconfirm
                  title={`Réactiver ${r.prenom} ${r.nom} ?`}
                  okText="Réactiver"
                  cancelText="Annuler"
                  onConfirm={() => activerUser(r.id).then(() => message.success('Compte réactivé'))}
                >
                  <Tooltip title="Réactiver">
                    <Button
                      size="small"
                      type="text"
                      icon={<CheckCircleOutlined />}
                      style={{ color: '#52c41a' }}
                    />
                  </Tooltip>
                </Popconfirm>
              )
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: isMobile ? 12 : 24, gap: 8 }}>
        <div>
          <Title level={isMobile ? 4 : 3} style={{ margin: 0 }}>Gestion des utilisateurs</Title>
          {!isMobile && (
            <Text type="secondary" style={{ fontSize: 13 }}>
              Comptes, rôles et accès à la plateforme
            </Text>
          )}
        </div>
        {canWrite && (
          <Button type="primary" icon={<UserAddOutlined />} onClick={() => setCreateOpen(true)}
            style={{ flexShrink: 0 }}>
            {isMobile ? null : 'Nouvel utilisateur'}
          </Button>
        )}
      </div>

      <DataTable<ManagedUser>
        columns={columns}
        dataSource={users}
        rowKey="id"
        loading={isLoading}
        size="middle"
        rowClassName={(r) => (!r.actif ? 'row-inactive' : '')}
        onExportClick={() => { setExportFormat('excel'); setExportOpen(true); }}
      />

      {/* ── Modal export utilisateurs ── */}
      <Modal
        open={exportOpen}
        onCancel={() => setExportOpen(false)}
        title="Exporter les utilisateurs"
        onOk={handleUserExport}
        okText={exportFormat === 'excel' ? 'Télécharger Excel' : 'Imprimer / PDF'}
        okButtonProps={{ style: { background: '#0d4f3c', borderColor: '#0d4f3c' } }}
        cancelText="Annuler"
        width={isMobile ? '94vw' : 420}
      >
        <div style={{ padding: '12px 0' }}>
          <p style={{ color: '#6b7280', fontSize: 13, marginBottom: 16 }}>
            {users.length.toLocaleString('fr-FR')} utilisateur{users.length > 1 ? 's' : ''} seront exportés.
          </p>
          <Radio.Group
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value)}
          >
            <Space direction="vertical" size={10}>
              <Radio value="excel">
                <Space>
                  <FileExcelOutlined style={{ color: '#217346' }} />
                  <span><strong>Excel (.xlsx)</strong> — idéal pour l'analyse</span>
                </Space>
              </Radio>
              <Radio value="print">
                <Space>
                  <PrinterOutlined style={{ color: '#0d4f3c' }} />
                  <span><strong>Imprimer / PDF</strong> — mise en page A4</span>
                </Space>
              </Radio>
            </Space>
          </Radio.Group>
        </div>
      </Modal>

      {/* ── Modal création ── */}
      <Modal
        title={
          <Space>
            <Avatar size={32} icon={<UserOutlined />} style={{ backgroundColor: '#534AB7' }} />
            <span>Nouvel utilisateur</span>
          </Space>
        }
        open={createOpen}
        onOk={handleCreate}
        onCancel={() => { setCreateOpen(false); createForm.resetFields(); }}
        okText="Créer le compte"
        cancelText="Annuler"
        confirmLoading={submitting}
        width={isMobile ? '94vw' : 520}
      >
        <Form form={createForm} layout="vertical" style={{ marginTop: 20 }}>
          <div style={{ background: '#fafafa', borderRadius: 8, padding: '16px 16px 4px', marginBottom: 16, border: '1px solid #f0f0f0' }}>
            <Text type="secondary" style={{ fontSize: 12, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Identité
            </Text>
            <Row gutter={12} style={{ marginTop: 12 }}>
              <Col span={12}>
                <Form.Item name="prenom" label="Prénom" rules={[{ required: true, message: 'Requis' }]} style={{ marginBottom: 12 }}>
                  <Input prefix={<UserOutlined style={{ color: '#ccc' }} />} placeholder="ex. Karlin" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="nom" label="Nom" rules={[{ required: true, message: 'Requis' }]} style={{ marginBottom: 12 }}>
                  <Input placeholder="ex. TCHOUMI" />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item name="email" label="Adresse email" rules={[{ required: true, type: 'email', message: 'Email invalide' }]} style={{ marginBottom: 12 }}>
              <Input prefix={<MailOutlined style={{ color: '#ccc' }} />} placeholder="prenom.nom@organisation.cm" />
            </Form.Item>
          </div>

          <div style={{ background: '#fafafa', borderRadius: 8, padding: '16px 16px 4px', border: '1px solid #f0f0f0' }}>
            <Text type="secondary" style={{ fontSize: 12, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Accès
            </Text>
            <Form.Item name="password" label="Mot de passe temporaire" rules={[{ required: true, min: 8, message: 'Minimum 8 caractères' }]} style={{ marginTop: 12, marginBottom: 12 }}>
              <Input.Password prefix={<KeyOutlined style={{ color: '#ccc' }} />} placeholder="8 caractères minimum" />
            </Form.Item>
            <Form.Item name="roleId" label="Rôle initial" style={{ marginBottom: 12 }}>
              <Select
                placeholder="Aucun rôle — à assigner après la création"
                allowClear
                options={roleOptions.map((r) => ({ value: r.id, label: r.libelle }))}
              />
            </Form.Item>
          </div>
        </Form>
      </Modal>

      {/* ── Modal édition ── */}
      <Modal
        title={
          editTarget ? (
            <Space>
              <Avatar
                size={32}
                style={{ backgroundColor: avatarColor(editTarget.nom), fontWeight: 600, fontSize: 12 }}
              >
                {initials(editTarget.prenom, editTarget.nom)}
              </Avatar>
              <span>Modifier {editTarget.prenom} {editTarget.nom}</span>
            </Space>
          ) : ''
        }
        open={!!editTarget}
        onOk={handleEdit}
        onCancel={() => setEditTarget(null)}
        okText="Enregistrer"
        cancelText="Annuler"
        confirmLoading={submitting}
        width={isMobile ? '94vw' : 460}
      >
        <Form form={editForm} layout="vertical" style={{ marginTop: 20 }}>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="prenom" label="Prénom" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="nom" label="Nom" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="email" label="Adresse email" rules={[{ required: true, type: 'email' }]}>
            <Input prefix={<MailOutlined style={{ color: '#ccc' }} />} />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Modal reset mot de passe ── */}
      <Modal
        title={
          <Space>
            <Avatar size={32} icon={<LockOutlined />} style={{ backgroundColor: '#d46b08' }} />
            <span>Réinitialiser le mot de passe</span>
          </Space>
        }
        open={!!resetTarget}
        onOk={handleReset}
        onCancel={() => { setResetTarget(null); resetForm.resetFields(); }}
        okText="Réinitialiser"
        okButtonProps={{ danger: true }}
        cancelText="Annuler"
        confirmLoading={submitting}
        width={isMobile ? '94vw' : 460}
      >
        {resetTarget && (
          <>
            <Alert
              style={{ marginTop: 16, marginBottom: 20 }}
              type="warning"
              showIcon
              message={
                <span>
                  Le nouveau mot de passe sera immédiatement actif pour{' '}
                  <strong>{resetTarget.prenom} {resetTarget.nom}</strong>.
                  Transmettez-le de façon sécurisée.
                </span>
              }
            />
            <Form form={resetForm} layout="vertical">
              <Form.Item
                name="newPassword"
                label="Nouveau mot de passe"
                rules={[{ required: true, min: 8, message: 'Minimum 8 caractères' }]}
              >
                <Input.Password placeholder="8 caractères minimum" />
              </Form.Item>
              <Form.Item
                name="confirm"
                label="Confirmer le mot de passe"
                dependencies={['newPassword']}
                rules={[
                  { required: true, message: 'Requis' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('newPassword') === value) return Promise.resolve();
                      return Promise.reject(new Error('Les mots de passe ne correspondent pas'));
                    },
                  }),
                ]}
              >
                <Input.Password placeholder="Répéter le mot de passe" />
              </Form.Item>
            </Form>
          </>
        )}
      </Modal>

      {/* ── Drawer gestion des rôles ── */}
      <Drawer
        title="Gestion des rôles"
        open={!!rolesTarget}
        onClose={() => { setRolesTarget(null); addRoleForm.resetFields(); }}
        width={isMobile ? '94vw' : 460}
      >
        {rolesTargetLive && (
          <>
            {/* Carte utilisateur */}
            <div style={{
              display: 'flex', alignItems: 'center', gap: 14,
              background: '#fafafa', borderRadius: 10, padding: '14px 16px',
              border: '1px solid #f0f0f0', marginBottom: 24,
            }}>
              <Avatar
                size={48}
                style={{ backgroundColor: avatarColor(rolesTargetLive.nom), fontWeight: 600, fontSize: 16, flexShrink: 0 }}
              >
                {initials(rolesTargetLive.prenom, rolesTargetLive.nom)}
              </Avatar>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 15 }}>
                  {rolesTargetLive.prenom} {rolesTargetLive.nom}
                </div>
                <div style={{ fontSize: 13, color: '#888', marginTop: 2 }}>{rolesTargetLive.email}</div>
                <div style={{ marginTop: 6 }}>
                  {rolesTargetLive.actif
                    ? <Badge status="success" text={<span style={{ fontSize: 12 }}>Compte actif</span>} />
                    : <Badge status="default" text={<span style={{ fontSize: 12, color: '#aaa' }}>Compte inactif</span>} />}
                </div>
              </div>
            </div>

            {/* Affectations actives */}
            <Text strong style={{ fontSize: 13 }}>Affectations actives</Text>
            {(rolesTargetLive.roles ?? []).length === 0 ? (
              <Empty
                description={<span style={{ fontSize: 13 }}>Aucun rôle affecté</span>}
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                style={{ margin: '16px 0' }}
              />
            ) : (
              <List
                style={{ marginTop: 8 }}
                dataSource={rolesTargetLive.roles}
                renderItem={(role) => (
                  <List.Item
                    style={{ padding: '10px 0' }}
                    actions={[
                      <Popconfirm
                        key="rev"
                        title="Révoquer ce rôle ?"
                        description="L'accès correspondant sera retiré immédiatement."
                        okText="Révoquer"
                        cancelText="Annuler"
                        okButtonProps={{ danger: true }}
                        onConfirm={() => handleRevoquerRole(role.assignmentId, rolesTargetLive.id)}
                      >
                        <Tooltip title="Révoquer">
                          <Button size="small" type="text" danger icon={<DeleteOutlined />} />
                        </Tooltip>
                      </Popconfirm>,
                    ]}
                  >
                    <Space size={10}>
                      <Tag
                        color={ROLE_COLORS[role.code] ?? 'default'}
                        style={{ margin: 0, fontSize: 11 }}
                      >
                        {role.code}
                      </Tag>
                      <Text style={{ fontSize: 13 }}>{role.libelle}</Text>
                    </Space>
                  </List.Item>
                )}
              />
            )}

            <Divider style={{ margin: '16px 0' }} />

            {/* Ajout d'un rôle */}
            <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 12 }}>
              <PlusOutlined style={{ marginRight: 6 }} />
              Ajouter une affectation
            </Text>
            <Form form={addRoleForm} layout="vertical">
              <Form.Item
                name="roleId"
                label="Rôle"
                rules={[{ required: true, message: 'Sélectionner un rôle' }]}
                style={{ marginBottom: 12 }}
              >
                <Select
                  placeholder="Choisir un rôle à assigner"
                  options={roleOptions
                    .filter((ro) => !(rolesTargetLive.roles ?? []).some((r) => r.code === ro.code))
                    .map((ro) => ({ value: ro.id, label: ro.libelle }))}
                />
              </Form.Item>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                loading={addRoleSubmitting}
                onClick={handleAddRole}
                block
              >
                Assigner le rôle
              </Button>
            </Form>
          </>
        )}
      </Drawer>

      <style>{`.row-inactive td { opacity: 0.45; }`}</style>
    </div>
  );
}

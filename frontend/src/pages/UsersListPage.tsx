import { useEffect, useState } from 'react';
import {
  Button, Tag, Space, Typography, Popconfirm,
  Modal, Form, Input, Select, message, Badge, Drawer,
  List, Divider, Empty, Row, Col, Alert, Avatar, Tooltip, Grid, Radio,
} from 'antd';
import { FileExcelOutlined, PrinterOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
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
import { ChampPerimetre, exigePerimetre } from '../components/ChampPerimetre';
import { useUsersStore, type ManagedUser } from '../store/users.store';
import { useAuthStore } from '../store/auth.store';
import { api } from '../lib/api';
import { BRAND } from '../theme/brand';

const { Title, Text } = Typography;

const ROLE_COLORS: Record<string, string> = {
  ADMIN_NATIONAL: 'red',
  ADMIN_SYSTEME: 'volcano',
  POINT_FOCAL_REGIONAL: 'blue',
  EQUIPE_CADRE_DISTRICT: 'blue',
  RESPONSABLE_FOSA: 'green',
  PARTENAIRE_TECHNIQUE: 'gold',
  UNITE_SIS_AUDIT: 'blue',
};

const AVATAR_PALETTE = [
  '#057ed3', BRAND.vert, '#c22127', '#8a1a1f', '#0b5a9e', BRAND.vert, '#8a6d00',
];

function avatarColor(name: string) {
  return AVATAR_PALETTE[(name.charCodeAt(0) ?? 0) % AVATAR_PALETTE.length];
}

function initials(prenom: string, nom: string) {
  return `${(prenom[0] ?? '').toUpperCase()}${(nom[0] ?? '').toUpperCase()}`;
}

interface RoleOption { id: string; code: string; libelle: string; typePerimetre?: string; }

export function UsersListPage() {
  const { t } = useTranslation('users');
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

  // Le libellé d'un rôle vient du backend (seedé en français) : on préfère la
  // traduction locale par code quand elle existe, et on retombe sur le
  // libellé serveur pour un code pas encore traduit (même pattern qu'AppLayout).
  const roleLabel = (role: { code: string; libelle: string }) =>
    t(`roleLabels.${role.code}`, role.libelle);

  const USER_EXPORT_COLUMNS: ExportColumn<ManagedUser>[] = [
    { label: t('export.columns.firstName'), value: (r) => r.prenom },
    { label: t('export.columns.lastName'),  value: (r) => r.nom },
    { label: t('export.columns.email'),     value: (r) => r.email },
    { label: t('export.columns.roles'),     value: (r) => (r.roles ?? []).map((ro) => roleLabel(ro)).join(', ') },
    { label: t('export.columns.status'),    value: (r) => r.actif ? t('table.active') : t('table.inactive') },
    { label: t('export.columns.createdAt'), value: (r) => new Date(r.createdAt).toLocaleDateString('fr-FR') },
    { label: t('export.columns.lastLogin'), value: (r) => r.derniereConnexion ? new Date(r.derniereConnexion).toLocaleDateString('fr-FR') : t('table.neverLoggedIn') },
    { label: t('export.columns.inactive90'), value: (r) => r.inactif ? t('export.yes') : '' },
  ];

  const handleUserExport = () => {
    if (exportFormat === 'excel') {
      exportToExcel(users, USER_EXPORT_COLUMNS, t('export.fileName'));
    } else {
      printTable(users, USER_EXPORT_COLUMNS, t('export.printTitle'), t('export.printSubtitle'));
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
  // Un rôle borné à un territoire exige de choisir ce territoire : sans lui, le compte verrait les fiches de tout le pays.
  const roleChoisiCreation = Form.useWatch('roleId', createForm);
  const roleChoisiAjout = Form.useWatch('roleId', addRoleForm);
  const perimetreCreation = roleOptions.find((r) => r.id === roleChoisiCreation)?.typePerimetre;
  const perimetreAjout = roleOptions.find((r) => r.id === roleChoisiAjout)?.typePerimetre;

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
      message.success(t('messages.createSuccess'));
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
      message.success(t('messages.updateSuccess'));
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
      message.success(t('messages.resetSuccess'));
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
      message.success(t('messages.roleAssigned'));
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
      message.success(t('messages.roleRevoked'));
    } catch {
      message.error(t('messages.revokeError'));
    }
  };

  const columns: ColumnsType<ManagedUser> = [
    {
      title: t('table.user'),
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
      title: t('table.roles'),
      key: 'roles',
      render: (_, r) => {
        const roles = r.roles ?? [];
        if (roles.length === 0) return <Text type="secondary" style={{ fontSize: 12 }}>{t('table.noRoles')}</Text>;
        return (
          <Space size={4} wrap>
            {roles.map((role) => (
              <Tag
                key={role.assignmentId}
                color={ROLE_COLORS[role.code] ?? 'default'}
                style={{ fontSize: 11, lineHeight: '20px', margin: 0 }}
              >
                {roleLabel(role)}
              </Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: t('table.status'),
      key: 'actif',
      width: 100,
      render: (_, r) =>
        r.actif
          ? <Badge status="success" text={<span style={{ fontSize: 13 }}>{t('table.active')}</span>} />
          : <Badge status="default" text={<span style={{ fontSize: 13, color: '#aaa' }}>{t('table.inactive')}</span>} />,
      filters: [{ text: t('table.active'), value: true }, { text: t('table.inactive'), value: false }],
      onFilter: (value, r) => r.actif === value,
    },
    {
      title: t('table.lastLogin'),
      key: 'derniereConnexion',
      width: 190,
      render: (_, r) => (
        <Space direction="vertical" size={2}>
          <span style={{ fontSize: 13, color: '#888' }}>
            {r.derniereConnexion
              ? new Date(r.derniereConnexion).toLocaleDateString('fr-FR')
              : t('table.neverLoggedIn')}
          </span>
          {r.inactif && <Tag color="red" style={{ margin: 0 }}>{t('table.inactive90')}</Tag>}
        </Space>
      ),
      filters: [{ text: t('table.inactive90'), value: true }],
      onFilter: (value, r) => !!r.inactif === value,
      sorter: (a, b) => (a.derniereConnexion ?? '').localeCompare(b.derniereConnexion ?? ''),
    },
    {
      title: t('table.createdAt'),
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
        const fullName = `${r.prenom} ${r.nom}`;
        return (
          <Space size={4}>
            <Tooltip title={t('tooltips.editProfile')}>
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
            <Tooltip title={t('tooltips.manageRoles')}>
              <Button
                size="small"
                type="text"
                icon={<TeamOutlined />}
                onClick={() => setRolesTarget(r)}
              />
            </Tooltip>
            {!isSelf && (
              <Tooltip title={t('tooltips.resetPassword')}>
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
                  title={t('popconfirm.deactivateTitle', { name: fullName })}
                  description={t('popconfirm.deactivateDesc')}
                  okText={t('popconfirm.deactivateOk')}
                  cancelText={t('popconfirm.cancel')}
                  okButtonProps={{ danger: true }}
                  onConfirm={() => desactiverUser(r.id).then(() => message.success(t('messages.deactivateSuccess')))}
                >
                  <Tooltip title={t('tooltips.deactivate')}>
                    <Button size="small" type="text" danger icon={<StopOutlined />} />
                  </Tooltip>
                </Popconfirm>
              ) : (
                <Popconfirm
                  title={t('popconfirm.reactivateTitle', { name: fullName })}
                  okText={t('popconfirm.reactivateOk')}
                  cancelText={t('popconfirm.cancel')}
                  onConfirm={() => activerUser(r.id).then(() => message.success(t('messages.reactivateSuccess')))}
                >
                  <Tooltip title={t('tooltips.reactivate')}>
                    <Button
                      size="small"
                      type="text"
                      icon={<CheckCircleOutlined />}
                      style={{ color: BRAND.primaireTexte }}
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
          <Title level={isMobile ? 4 : 3} style={{ margin: 0 }}>{t('page.title')}</Title>
          {!isMobile && (
            <Text type="secondary" style={{ fontSize: 13 }}>
              {t('page.subtitle')}
            </Text>
          )}
        </div>
        {canWrite && (
          <Button type="primary" icon={<UserAddOutlined />} onClick={() => setCreateOpen(true)}
            style={{ flexShrink: 0 }}>
            {isMobile ? null : t('page.newUser')}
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
        title={t('export.modalTitle')}
        onOk={handleUserExport}
        okText={exportFormat === 'excel' ? t('export.downloadExcel') : t('export.printPdf')}
        okButtonProps={{ style: { background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre } }}
        cancelText={t('export.cancel')}
        width={isMobile ? '94vw' : 420}
      >
        <div style={{ padding: '12px 0' }}>
          <p style={{ color: '#6b7280', fontSize: 13, marginBottom: 16 }}>
            {t('export.count', { count: users.length })}
          </p>
          <Radio.Group
            value={exportFormat}
            onChange={(e) => setExportFormat(e.target.value)}
          >
            <Space direction="vertical" size={10}>
              <Radio value="excel">
                <Space>
                  <FileExcelOutlined style={{ color: '#217346' }} />
                  <span><strong>{t('export.excelOption')}</strong> {t('export.excelDesc')}</span>
                </Space>
              </Radio>
              <Radio value="print">
                <Space>
                  <PrinterOutlined style={{ color: BRAND.primaireTexte }} />
                  <span><strong>{t('export.printOption')}</strong> {t('export.printDesc')}</span>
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
            <Avatar size={32} icon={<UserOutlined />} style={{ backgroundColor: '#057ed3' }} />
            <span>{t('modals.create.title')}</span>
          </Space>
        }
        open={createOpen}
        onOk={handleCreate}
        onCancel={() => { setCreateOpen(false); createForm.resetFields(); }}
        okText={t('modals.create.okText')}
        cancelText={t('export.cancel')}
        confirmLoading={submitting}
        width={isMobile ? '94vw' : 520}
      >
        <Form
          form={createForm}
          layout="vertical"
          style={{ marginTop: 20 }}
          onValuesChange={(changed) => {
            if ('roleId' in changed) createForm.setFieldValue('perimetreLocaliteId', undefined);
          }}
        >
          <div style={{ background: '#fafafa', borderRadius: 8, padding: '16px 16px 4px', marginBottom: 16, border: '1px solid #f0f0f0' }}>
            <Text type="secondary" style={{ fontSize: 12, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              {t('modals.create.sectionIdentity')}
            </Text>
            <Row gutter={12} style={{ marginTop: 12 }}>
              <Col span={12}>
                <Form.Item name="prenom" label={t('form.firstName')} rules={[{ required: true, message: t('form.required') }]} style={{ marginBottom: 12 }}>
                  <Input prefix={<UserOutlined style={{ color: '#ccc' }} />} placeholder={t('form.firstNamePlaceholder')} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="nom" label={t('form.lastName')} rules={[{ required: true, message: t('form.required') }]} style={{ marginBottom: 12 }}>
                  <Input placeholder={t('form.lastNamePlaceholder')} />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item name="email" label={t('form.email')} rules={[{ required: true, type: 'email', message: t('form.emailInvalid') }]} style={{ marginBottom: 12 }}>
              <Input prefix={<MailOutlined style={{ color: '#ccc' }} />} placeholder={t('form.emailPlaceholder')} />
            </Form.Item>
          </div>

          <div style={{ background: '#fafafa', borderRadius: 8, padding: '16px 16px 4px', border: '1px solid #f0f0f0' }}>
            <Text type="secondary" style={{ fontSize: 12, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              {t('modals.create.sectionAccess')}
            </Text>
            <Form.Item name="password" label={t('modals.create.passwordLabel')} rules={[{ required: true, min: 8, message: t('form.minPassword') }]} style={{ marginTop: 12, marginBottom: 12 }}>
              <Input.Password prefix={<KeyOutlined style={{ color: '#ccc' }} />} placeholder={t('modals.create.passwordPlaceholder')} />
            </Form.Item>
            <Form.Item name="roleId" label={t('modals.create.roleLabel')} style={{ marginBottom: 12 }}>
              <Select
                placeholder={t('modals.create.rolePlaceholder')}
                allowClear
                options={roleOptions.map((r) => ({ value: r.id, label: roleLabel(r) }))}
              />
            </Form.Item>
            {exigePerimetre(perimetreCreation) && (
              <Form.Item
                name="perimetreLocaliteId"
                label={t('scope.label')}
                extra={t('scope.help')}
                rules={[{ required: true, message: t('scope.required') }]}
                style={{ marginBottom: 12 }}
              >
                <ChampPerimetre type={perimetreCreation} />
              </Form.Item>
            )}
            <Form.Item
              name="derogationFormation"
              label={t('modals.create.waiverLabel')}
              extra={t('modals.create.waiverHelp')}
              style={{ marginBottom: 0 }}
            >
              <Input.TextArea rows={2} maxLength={1000} placeholder={t('modals.create.waiverPlaceholder')} />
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
              <span>{t('modals.edit.titlePrefix')} {editTarget.prenom} {editTarget.nom}</span>
            </Space>
          ) : ''
        }
        open={!!editTarget}
        onOk={handleEdit}
        onCancel={() => setEditTarget(null)}
        okText={t('modals.edit.okText')}
        cancelText={t('export.cancel')}
        confirmLoading={submitting}
        width={isMobile ? '94vw' : 460}
      >
        <Form form={editForm} layout="vertical" style={{ marginTop: 20 }}>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="prenom" label={t('form.firstName')} rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="nom" label={t('form.lastName')} rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="email" label={t('form.email')} rules={[{ required: true, type: 'email' }]}>
            <Input prefix={<MailOutlined style={{ color: '#ccc' }} />} />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Modal reset mot de passe ── */}
      <Modal
        title={
          <Space>
            <Avatar size={32} icon={<LockOutlined />} style={{ backgroundColor: '#057ed3' }} />
            <span>{t('modals.reset.title')}</span>
          </Space>
        }
        open={!!resetTarget}
        onOk={handleReset}
        onCancel={() => { setResetTarget(null); resetForm.resetFields(); }}
        okText={t('modals.reset.okText')}
        okButtonProps={{ danger: true }}
        cancelText={t('export.cancel')}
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
                  {t('modals.reset.alertPrefix')}{' '}
                  <strong>{resetTarget.prenom} {resetTarget.nom}</strong>.
                  {' '}{t('modals.reset.alertSuffix')}
                </span>
              }
            />
            <Form form={resetForm} layout="vertical">
              <Form.Item
                name="newPassword"
                label={t('modals.reset.newPasswordLabel')}
                rules={[{ required: true, min: 8, message: t('form.minPassword') }]}
              >
                <Input.Password placeholder={t('modals.reset.newPasswordPlaceholder')} />
              </Form.Item>
              <Form.Item
                name="confirm"
                label={t('modals.reset.confirmLabel')}
                dependencies={['newPassword']}
                rules={[
                  { required: true, message: t('form.required') },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('newPassword') === value) return Promise.resolve();
                      return Promise.reject(new Error(t('modals.reset.mismatch')));
                    },
                  }),
                ]}
              >
                <Input.Password placeholder={t('modals.reset.confirmPlaceholder')} />
              </Form.Item>
            </Form>
          </>
        )}
      </Modal>

      {/* ── Drawer gestion des rôles ── */}
      <Drawer
        title={t('drawer.title')}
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
                    ? <Badge status="success" text={<span style={{ fontSize: 12 }}>{t('drawer.accountActive')}</span>} />
                    : <Badge status="default" text={<span style={{ fontSize: 12, color: '#aaa' }}>{t('drawer.accountInactive')}</span>} />}
                </div>
              </div>
            </div>

            {/* Affectations actives */}
            <Text strong style={{ fontSize: 13 }}>{t('drawer.activeAssignments')}</Text>
            {(rolesTargetLive.roles ?? []).length === 0 ? (
              <Empty
                description={<span style={{ fontSize: 13 }}>{t('drawer.noRoleAssigned')}</span>}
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
                        title={t('popconfirm.revokeTitle')}
                        description={t('popconfirm.revokeDesc')}
                        okText={t('popconfirm.revokeOk')}
                        cancelText={t('popconfirm.cancel')}
                        okButtonProps={{ danger: true }}
                        onConfirm={() => handleRevoquerRole(role.assignmentId, rolesTargetLive.id)}
                      >
                        <Tooltip title={t('tooltips.revoke')}>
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
                      <Text style={{ fontSize: 13 }}>{roleLabel(role)}</Text>
                    </Space>
                  </List.Item>
                )}
              />
            )}

            <Divider style={{ margin: '16px 0' }} />

            {/* Ajout d'un rôle */}
            <Text strong style={{ fontSize: 13, display: 'block', marginBottom: 12 }}>
              <PlusOutlined style={{ marginRight: 6 }} />
              {t('drawer.addAssignment')}
            </Text>
            <Form
              form={addRoleForm}
              layout="vertical"
              onValuesChange={(changed) => {
                if ('roleId' in changed) addRoleForm.setFieldValue('perimetreLocaliteId', undefined);
              }}
            >
              <Form.Item
                name="roleId"
                label={t('drawer.roleLabel')}
                rules={[{ required: true, message: t('drawer.roleRequired') }]}
                style={{ marginBottom: 12 }}
              >
                <Select
                  placeholder={t('drawer.rolePlaceholder')}
                  options={roleOptions
                    .filter((ro) => !(rolesTargetLive.roles ?? []).some((r) => r.code === ro.code))
                    .map((ro) => ({ value: ro.id, label: roleLabel(ro) }))}
                />
              </Form.Item>
              {exigePerimetre(perimetreAjout) && (
                <Form.Item
                  name="perimetreLocaliteId"
                  label={t('scope.label')}
                  extra={t('scope.help')}
                  rules={[{ required: true, message: t('scope.required') }]}
                  style={{ marginBottom: 12 }}
                >
                  <ChampPerimetre type={perimetreAjout} />
                </Form.Item>
              )}
              <Button
                type="primary"
                icon={<PlusOutlined />}
                loading={addRoleSubmitting}
                onClick={handleAddRole}
                block
              >
                {t('drawer.assignButton')}
              </Button>
            </Form>
          </>
        )}
      </Drawer>

      <style>{`.row-inactive td { opacity: 0.45; }`}</style>
    </div>
  );
}

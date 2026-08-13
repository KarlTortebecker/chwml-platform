import { useEffect, useState } from 'react';
import {
  Table, Button, Tag, Space, Typography, Popconfirm,
  Modal, Form, Input, Select, message, Badge,
} from 'antd';
import {
  UserAddOutlined, EditOutlined, LockOutlined,
  StopOutlined, CheckCircleOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useUsersStore, type ManagedUser } from '../store/users.store';
import { useAuthStore } from '../store/auth.store';
import { api } from '../lib/api';

const { Title } = Typography;

const ROLE_COLORS: Record<string, string> = {
  ADMIN_NATIONAL: 'red',
  POINT_FOCAL_REGIONAL: 'blue',
  EQUIPE_CADRE_DISTRICT: 'cyan',
  RESPONSABLE_FOSA: 'green',
  PARTENAIRE_TECHNIQUE: 'orange',
  UNITE_SIS_AUDIT: 'purple',
};

interface RoleOption { id: string; code: string; libelle: string; }

export function UsersListPage() {
  const { users, isLoading, fetchUsers, createUser, updateUser, resetPassword, desactiverUser, activerUser } = useUsersStore();
  const { user: currentUser, hasRole } = useAuthStore();
  const canWrite = hasRole('ADMIN_NATIONAL');

  const [roleOptions, setRoleOptions] = useState<RoleOption[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ManagedUser | null>(null);
  const [resetTarget, setResetTarget] = useState<ManagedUser | null>(null);
  const [createForm] = Form.useForm();
  const [editForm] = Form.useForm();
  const [resetForm] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchUsers();
    api.get<RoleOption[]>('/acces/roles').then(({ data }) => setRoleOptions(data)).catch(() => {});
  }, [fetchUsers]);

  const handleCreate = async () => {
    try {
      const values = await createForm.validateFields();
      setSubmitting(true);
      await createUser(values);
      message.success('Utilisateur créé');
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
      message.success('Utilisateur modifié');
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

  const columns: ColumnsType<ManagedUser> = [
    {
      title: 'Nom complet',
      key: 'nom',
      render: (_, r) => `${r.prenom} ${r.nom}`,
      sorter: (a, b) => a.nom.localeCompare(b.nom),
    },
    {
      title: 'Email',
      dataIndex: 'email',
    },
    {
      title: 'Rôle(s)',
      key: 'roles',
      render: (_, r) => {
        const roles = r.roles ?? [];
        return roles.length === 0
          ? <Tag>Aucun rôle</Tag>
          : roles.map((role) => (
            <Tag key={role.assignmentId} color={ROLE_COLORS[role.code] ?? 'default'}>
              {role.code}
            </Tag>
          ));
      },
    },
    {
      title: 'Statut',
      key: 'actif',
      render: (_, r) =>
        r.actif
          ? <Badge status="success" text="Actif" />
          : <Badge status="default" text="Inactif" />,
      filters: [
        { text: 'Actif', value: true },
        { text: 'Inactif', value: false },
      ],
      onFilter: (value, r) => r.actif === value,
    },
    {
      title: 'Créé le',
      dataIndex: 'createdAt',
      render: (v) => new Date(v).toLocaleDateString('fr-FR'),
      sorter: (a, b) => a.createdAt.localeCompare(b.createdAt),
    },
    {
      title: 'Actions',
      key: 'actions',
      render: (_, r) => {
        const isSelf = r.id === currentUser?.id;
        return (
          <Space size="small">
            {canWrite && (
              <>
                <Button
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => {
                    setEditTarget(r);
                    editForm.setFieldsValue({ email: r.email, nom: r.nom, prenom: r.prenom });
                  }}
                />
                {!isSelf && (
                  <Button
                    size="small"
                    icon={<LockOutlined />}
                    onClick={() => setResetTarget(r)}
                  />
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
                      <Button size="small" danger icon={<StopOutlined />} />
                    </Popconfirm>
                  ) : (
                    <Popconfirm
                      title={`Réactiver ${r.prenom} ${r.nom} ?`}
                      okText="Réactiver"
                      cancelText="Annuler"
                      onConfirm={() => activerUser(r.id).then(() => message.success('Compte réactivé'))}
                    >
                      <Button size="small" icon={<CheckCircleOutlined />} style={{ color: '#52c41a', borderColor: '#52c41a' }} />
                    </Popconfirm>
                  )
                )}
              </>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <Title level={3} style={{ margin: 0 }}>Gestion des utilisateurs</Title>
        {canWrite && (
          <Button type="primary" icon={<UserAddOutlined />} onClick={() => setCreateOpen(true)}>
            Nouvel utilisateur
          </Button>
        )}
      </div>

      <Table
        dataSource={users}
        columns={columns}
        rowKey="id"
        loading={isLoading}
        pagination={{ pageSize: 20, showTotal: (total) => `${total} utilisateur(s)` }}
        rowClassName={(r) => (!r.actif ? 'row-inactive' : '')}
      />

      {/* Modal création */}
      <Modal
        title="Nouvel utilisateur"
        open={createOpen}
        onOk={handleCreate}
        onCancel={() => { setCreateOpen(false); createForm.resetFields(); }}
        okText="Créer"
        cancelText="Annuler"
        confirmLoading={submitting}
      >
        <Form form={createForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="prenom" label="Prénom" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="nom" label="Nom" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="password" label="Mot de passe" rules={[{ required: true, min: 8 }]}>
            <Input.Password />
          </Form.Item>
          <Form.Item name="roleId" label="Rôle initial (optionnel)">
            <Select
              placeholder="Sélectionner un rôle"
              allowClear
              options={roleOptions.map((r) => ({ value: r.id, label: r.libelle }))}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal édition */}
      <Modal
        title={editTarget ? `Modifier ${editTarget.prenom} ${editTarget.nom}` : ''}
        open={!!editTarget}
        onOk={handleEdit}
        onCancel={() => setEditTarget(null)}
        okText="Enregistrer"
        cancelText="Annuler"
        confirmLoading={submitting}
      >
        <Form form={editForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item name="prenom" label="Prénom" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="nom" label="Nom" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      {/* Modal reset mot de passe */}
      <Modal
        title={resetTarget ? `Réinitialiser le mot de passe de ${resetTarget.prenom} ${resetTarget.nom}` : ''}
        open={!!resetTarget}
        onOk={handleReset}
        onCancel={() => { setResetTarget(null); resetForm.resetFields(); }}
        okText="Réinitialiser"
        cancelText="Annuler"
        confirmLoading={submitting}
      >
        <Form form={resetForm} layout="vertical" style={{ marginTop: 16 }}>
          <Form.Item
            name="newPassword"
            label="Nouveau mot de passe"
            rules={[{ required: true, min: 8, message: 'Minimum 8 caractères' }]}
          >
            <Input.Password />
          </Form.Item>
          <Form.Item
            name="confirm"
            label="Confirmer"
            dependencies={['newPassword']}
            rules={[
              { required: true },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('newPassword') === value) return Promise.resolve();
                  return Promise.reject(new Error('Les mots de passe ne correspondent pas'));
                },
              }),
            ]}
          >
            <Input.Password />
          </Form.Item>
        </Form>
      </Modal>

      <style>{`.row-inactive td { opacity: 0.5; }`}</style>
    </div>
  );
}

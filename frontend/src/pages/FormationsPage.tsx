import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Button, DatePicker, Form, Input, Modal, Select, Space, Table, Tag, Typography, message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth.store';

const { Title, Text } = Typography;

interface LigneFormation {
  id: string;
  email: string;
  nomComplet: string;
  profil: string | null;
  structure: string | null;
  organisateur: 'SECRETARIAT_TECHNIQUE' | 'POINT_FOCAL_REGIONAL';
  dateSession: string;
  modules: string | null;
  resultat: 'VALIDEE' | 'NON_VALIDEE' | 'DEROGATION';
  commentaire: string | null;
  enregistrePar?: { nom: string; prenom: string };
}

const COULEUR_RESULTAT: Record<LigneFormation['resultat'], string> = {
  VALIDEE: 'green',
  NON_VALIDEE: 'red',
  DEROGATION: 'orange',
};

/** Journal de formation des nouveaux utilisateurs (manuel de gouvernance, POS-07). */
export function FormationsPage() {
  const { t } = useTranslation('registres');
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const peutEcrire = hasPermission('FORMATION_MANAGE');
  const [lignes, setLignes] = useState<LigneFormation[]>([]);
  const [chargement, setChargement] = useState(false);
  const [recherche, setRecherche] = useState('');
  const [ouvert, setOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [form] = Form.useForm();

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const { data } = await api.get<LigneFormation[]>('/gouvernance/formations');
      setLignes(data);
    } catch {
      message.error(t('errors.load'));
    } finally {
      setChargement(false);
    }
  }, [t]);

  useEffect(() => { void charger(); }, [charger]);

  const visibles = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return q
      ? lignes.filter((l) => `${l.nomComplet} ${l.email} ${l.structure ?? ''}`.toLowerCase().includes(q))
      : lignes;
  }, [lignes, recherche]);

  const enregistrer = async () => {
    setEnCours(true);
    try {
      const v = await form.validateFields();
      await api.post('/gouvernance/formations', {
        ...v,
        dateSession: (v.dateSession as dayjs.Dayjs).format('YYYY-MM-DD'),
      });
      message.success(t('formation.saved'));
      setOuvert(false);
      form.resetFields();
      void charger();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
      if (msg) message.error(Array.isArray(msg) ? msg.join(' ; ') : msg);
    } finally {
      setEnCours(false);
    }
  };

  const colonnes: ColumnsType<LigneFormation> = [
    {
      title: t('formation.date'), dataIndex: 'dateSession', width: 110,
      render: (v: string) => dayjs(v).format('DD/MM/YYYY'),
      sorter: (a, b) => a.dateSession.localeCompare(b.dateSession),
      defaultSortOrder: 'descend',
    },
    {
      title: t('formation.person'), key: 'personne',
      render: (_, l) => (
        <Space direction="vertical" size={0}>
          <Text strong>{l.nomComplet}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>{l.email}</Text>
          {l.structure && <Text type="secondary" style={{ fontSize: 12 }}>{l.structure}</Text>}
        </Space>
      ),
    },
    { title: t('formation.profile'), dataIndex: 'profil', render: (v: string | null) => v ?? '—' },
    { title: t('formation.organizer'), dataIndex: 'organisateur', render: (v: string, l) => (l.resultat === 'DEROGATION' ? '—' : t(`formation.organizers.${v}`)) },
    { title: t('formation.modules'), dataIndex: 'modules', render: (v: string | null) => v ?? '—' },
    {
      title: t('formation.result'), dataIndex: 'resultat', width: 150,
      render: (v: LigneFormation['resultat']) => <Tag color={COULEUR_RESULTAT[v]}>{t(`formation.results.${v}`)}</Tag>,
      filters: (['VALIDEE', 'NON_VALIDEE', 'DEROGATION'] as const).map((v) => ({ text: t(`formation.results.${v}`), value: v })),
      onFilter: (value, l) => l.resultat === value,
    },
    { title: t('formation.comment'), dataIndex: 'commentaire', render: (v: string | null) => v ?? '—' },
    {
      title: t('formation.recordedBy'), key: 'par', width: 150,
      render: (_, l) => (l.enregistrePar ? `${l.enregistrePar.prenom} ${l.enregistrePar.nom}` : '—'),
    },
  ];

  return (
    <div style={{ padding: '0 0 40px' }}>
      <Title level={3} style={{ marginBottom: 4 }}>{t('formation.title')}</Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>{t('formation.subtitle')}</Text>
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message={t('formation.rule')} />
      <Space style={{ marginBottom: 16 }} wrap>
        <Input.Search
          allowClear placeholder={t('formation.search')} aria-label={t('formation.search')} style={{ width: 320 }}
          value={recherche} onChange={(e) => setRecherche(e.target.value)}
        />
        {peutEcrire && (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOuvert(true)}>
            {t('formation.add')}
          </Button>
        )}
      </Space>
      <Table
        rowKey="id" size="middle" loading={chargement} columns={colonnes} dataSource={visibles}
        scroll={{ x: 1000 }} pagination={{ pageSize: 20, showSizeChanger: false }}
        locale={{ emptyText: t('formation.empty') }}
      />
      <Modal
        open={ouvert} title={t('formation.add')} onCancel={() => setOuvert(false)}
        onOk={enregistrer} confirmLoading={enCours} okText={t('actions.save')} cancelText={t('actions.cancel')}
        destroyOnClose
      >
        <Form
          form={form} layout="vertical"
          initialValues={{ organisateur: 'SECRETARIAT_TECHNIQUE', resultat: 'VALIDEE', dateSession: dayjs() }}
        >
          <Form.Item name="nomComplet" label={t('formation.person')} rules={[{ required: true, min: 2 }]}>
            <Input maxLength={200} />
          </Form.Item>
          <Form.Item name="email" label={t('formation.email')} rules={[{ required: true, type: 'email' }]} extra={t('formation.emailHelp')}>
            <Input maxLength={255} />
          </Form.Item>
          <Form.Item name="profil" label={t('formation.profile')}>
            <Input maxLength={60} />
          </Form.Item>
          <Form.Item name="structure" label={t('formation.structure')} extra={t('formation.structureHelp')}>
            <Input maxLength={200} />
          </Form.Item>
          <Form.Item name="organisateur" label={t('formation.organizer')} rules={[{ required: true }]}>
            <Select options={(['SECRETARIAT_TECHNIQUE', 'POINT_FOCAL_REGIONAL'] as const).map((v) => ({ value: v, label: t(`formation.organizers.${v}`) }))} />
          </Form.Item>
          <Form.Item name="dateSession" label={t('formation.date')} rules={[{ required: true }]}>
            <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="modules" label={t('formation.modules')}>
            <Input.TextArea rows={2} maxLength={2000} />
          </Form.Item>
          <Form.Item name="resultat" label={t('formation.result')} rules={[{ required: true }]}>
            <Select options={(['VALIDEE', 'NON_VALIDEE'] as const).map((v) => ({ value: v, label: t(`formation.results.${v}`) }))} />
          </Form.Item>
          <Form.Item name="commentaire" label={t('formation.comment')}>
            <Input.TextArea rows={2} maxLength={2000} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

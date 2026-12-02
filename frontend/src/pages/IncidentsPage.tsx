import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Button, DatePicker, Form, Input, Modal, Popconfirm, Select, Space, Table, Tag, Typography, message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { api } from '../lib/api';
import { useAuthStore } from '../store/auth.store';

const { Title, Text } = Typography;

type Statut = 'SIGNALE' | 'ACCUSE' | 'TRANSMIS' | 'RESOLU';
type Gravite = 'CRITIQUE' | 'STANDARD';
type Action = 'accuser' | 'transmettre' | 'resoudre' | 'reclasser';

interface Incident {
  id: string;
  reference: string;
  titre: string;
  description: string;
  categorie: string;
  gravite: Gravite | null;
  statut: Statut;
  signalePar: string;
  signaleLe: string;
  accuseLe: string | null;
  transmisLe: string | null;
  transmisA: string | null;
  resoluLe: string | null;
  resolution: string | null;
  examineLe: string | null;
  reclassements: { de: Gravite; vers: Gravite; motif: string; le: string }[] | null;
  echeanceAccuse: string;
  echeanceResolution: string | null;
  accuseEnRetard: boolean;
  resolutionEnRetard: boolean;
  enRetard: boolean;
}

interface Resume { total: number; ouverts: number; enRetard: number; aExaminer: number }

const CATEGORIES = ['CONNEXION', 'SAISIE', 'COMPORTEMENT', 'SECURITE', 'AUTRE'] as const;
const COULEUR_STATUT: Record<Statut, string> = { SIGNALE: 'blue', ACCUSE: 'gold', TRANSMIS: 'purple', RESOLU: 'green' };
const dh = (v: string | null) => (v ? dayjs(v).format('DD/MM/YYYY HH:mm') : '—');

/** Journal des incidents du service d'assistance (manuel de gouvernance, POS-08). */
export function IncidentsPage() {
  const { t } = useTranslation('registres');
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const peutEcrire = hasPermission('INCIDENT_MANAGE');
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [resume, setResume] = useState<Resume | null>(null);
  const [canal, setCanal] = useState<string | null | undefined>(undefined);
  const [alertesActives, setAlertesActives] = useState(false);
  const [chargement, setChargement] = useState(false);
  const [creation, setCreation] = useState(false);
  const [action, setAction] = useState<{ type: Action; incident: Incident } | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [formCreation] = Form.useForm();
  const [formAction] = Form.useForm();

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const [liste, c] = await Promise.all([
        api.get<{ incidents: Incident[]; resume: Resume }>('/gouvernance/incidents'),
        api.get<{ canal: string | null; alertesActives: boolean }>('/gouvernance/incidents/canal'),
      ]);
      setIncidents(liste.data.incidents);
      setResume(liste.data.resume);
      setCanal(c.data.canal);
      setAlertesActives(c.data.alertesActives);
    } catch {
      message.error(t('errors.load'));
    } finally {
      setChargement(false);
    }
  }, [t]);

  useEffect(() => { void charger(); }, [charger]);

  const erreur = (err: unknown) => {
    const msg = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
    if (msg) message.error(Array.isArray(msg) ? msg.join(' ; ') : msg);
  };

  const creer = async () => {
    setEnCours(true);
    try {
      const v = await formCreation.validateFields();
      await api.post('/gouvernance/incidents', { ...v, signaleLe: (v.signaleLe as dayjs.Dayjs).toISOString() });
      message.success(t('incident.saved'));
      setCreation(false);
      formCreation.resetFields();
      void charger();
    } catch (err) {
      erreur(err);
    } finally {
      setEnCours(false);
    }
  };

  const executer = async () => {
    if (!action) return;
    setEnCours(true);
    try {
      const valeurs = await formAction.validateFields();
      await api.patch(`/gouvernance/incidents/${action.incident.id}/${action.type}`, valeurs);
      message.success(t('incident.updated'));
      setAction(null);
      formAction.resetFields();
      void charger();
    } catch (err) {
      erreur(err);
    } finally {
      setEnCours(false);
    }
  };

  const examiner = async (i: Incident) => {
    try {
      await api.patch(`/gouvernance/incidents/${i.id}/examiner`);
      void charger();
    } catch (err) {
      erreur(err);
    }
  };

  const colonnes: ColumnsType<Incident> = [
    { title: t('incident.reference'), dataIndex: 'reference', width: 120, sorter: (a, b) => a.reference.localeCompare(b.reference), defaultSortOrder: 'descend' },
    {
      title: t('incident.titleCol'), key: 'titre', width: 280,
      render: (_, i) => (
        <Space direction="vertical" size={0}>
          <Text strong>{i.titre}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>{t(`incident.categories.${i.categorie}`)} — {i.signalePar}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>{t('incident.reportedAt')} {dh(i.signaleLe)}</Text>
        </Space>
      ),
    },
    {
      title: t('incident.severity'), dataIndex: 'gravite', width: 100,
      render: (v: Gravite | null) => (v ? <Tag color={v === 'CRITIQUE' ? 'red' : 'default'}>{t(`incident.severities.${v}`)}</Tag> : <Text type="secondary">{t('incident.unclassified')}</Text>),
    },
    {
      title: t('incident.status'), dataIndex: 'statut', width: 120,
      render: (v: Statut) => <Tag color={COULEUR_STATUT[v]}>{t(`incident.statuses.${v}`)}</Tag>,
      filters: (['SIGNALE', 'ACCUSE', 'TRANSMIS', 'RESOLU'] as const).map((v) => ({ text: t(`incident.statuses.${v}`), value: v })),
      onFilter: (value, i) => i.statut === value,
    },
    {
      title: t('incident.ack'), key: 'accuse', width: 170,
      render: (_, i) => (
        <Space direction="vertical" size={0}>
          <span>{dh(i.accuseLe)}</span>
          <Text type={i.accuseEnRetard ? 'danger' : 'secondary'} style={{ fontSize: 12 }}>{t('incident.due', { date: dh(i.echeanceAccuse) })}</Text>
        </Space>
      ),
    },
    {
      title: t('incident.resolution'), key: 'resolution', width: 190,
      render: (_, i) => (
        <Space direction="vertical" size={0}>
          <span>{dh(i.resoluLe ?? i.transmisLe)}{i.transmisA && !i.resoluLe ? ` → ${i.transmisA}` : ''}</span>
          {i.echeanceResolution && (
            <Text type={i.resolutionEnRetard ? 'danger' : 'secondary'} style={{ fontSize: 12 }}>{t('incident.due', { date: dh(i.echeanceResolution) })}</Text>
          )}
        </Space>
      ),
    },
    {
      title: t('incident.delay'), key: 'retard', width: 130,
      render: (_, i) => (
        <Space direction="vertical" size={2}>
          {i.enRetard ? <Tag color="red" style={{ margin: 0 }}>{t('incident.late')}</Tag> : <Tag color="green" style={{ margin: 0 }}>{t('incident.onTime')}</Tag>}
          {i.examineLe && <Text type="secondary" style={{ fontSize: 12 }}>{t('incident.reviewedOn', { date: dayjs(i.examineLe).format('DD/MM/YYYY') })}</Text>}
        </Space>
      ),
      filters: [{ text: t('incident.late'), value: true }],
      onFilter: (value, i) => i.enRetard === value,
    },
    ...(peutEcrire ? [{
      title: '', key: 'actions', width: 150, fixed: 'right' as const,
      render: (_: unknown, i: Incident) => (
        <Space direction="vertical" size={4}>
          {i.statut === 'SIGNALE' && <Button size="small" type="primary" onClick={() => setAction({ type: 'accuser', incident: i })}>{t('incident.actions.accuser')}</Button>}
          {i.statut === 'ACCUSE' && <Button size="small" onClick={() => setAction({ type: 'transmettre', incident: i })}>{t('incident.actions.transmettre')}</Button>}
          {(i.statut === 'ACCUSE' || i.statut === 'TRANSMIS') && <Button size="small" onClick={() => setAction({ type: 'reclasser', incident: i })}>{t('incident.actions.reclasser')}</Button>}
          {(i.statut === 'ACCUSE' || i.statut === 'TRANSMIS') && <Button size="small" onClick={() => setAction({ type: 'resoudre', incident: i })}>{t('incident.actions.resoudre')}</Button>}
          {!i.examineLe && (
            <Popconfirm title={t('incident.confirmReviewed')} okText={t('actions.confirm')} cancelText={t('actions.cancel')} onConfirm={() => examiner(i)}>
              <Button size="small" type="link" style={{ padding: 0 }}>{t('incident.markReviewed')}</Button>
            </Popconfirm>
          )}
        </Space>
      ),
    }] : []),
  ];

  return (
    <div style={{ padding: '0 0 40px' }}>
      <Title level={3} style={{ marginBottom: 4 }}>{t('incident.title')}</Title>
      <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>{t('incident.subtitle')}</Text>
      {canal !== undefined && (
        canal
          ? <Alert type="info" showIcon style={{ marginBottom: 16 }} message={t('incident.channel', { canal })} />
          : <Alert type="warning" showIcon style={{ marginBottom: 16 }} message={t('incident.noChannel')} />
      )}
      <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
        {t(alertesActives ? 'incident.alertsOn' : 'incident.alertsOff')}
      </Text>
      {resume && (
        <Space size={8} wrap style={{ marginBottom: 16 }}>
          <Tag>{t('incident.summary.total', { count: resume.total })}</Tag>
          <Tag color="blue">{t('incident.summary.open', { count: resume.ouverts })}</Tag>
          <Tag color={resume.enRetard ? 'red' : 'green'}>{t('incident.summary.late', { count: resume.enRetard })}</Tag>
          <Tag color={resume.aExaminer ? 'orange' : 'green'}>{t('incident.summary.toReview', { count: resume.aExaminer })}</Tag>
        </Space>
      )}
      {peutEcrire && (
        <div style={{ marginBottom: 16 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreation(true)}>{t('incident.add')}</Button>
        </div>
      )}
      <Table
        rowKey="id" size="middle" loading={chargement} columns={colonnes} dataSource={incidents}
        scroll={{ x: 1250 }} pagination={{ pageSize: 20, showSizeChanger: false }}
        expandable={{ expandedRowRender: (i) => (
          <Space direction="vertical" size={4}>
            <Text>{i.description}</Text>
            {i.reclassements?.map((r) => (
              <Text key={r.le} type="secondary">
                {t('incident.reclassified', { de: t(`incident.severities.${r.de}`), vers: t(`incident.severities.${r.vers}`), date: dayjs(r.le).format('DD/MM/YYYY HH:mm'), motif: r.motif })}
              </Text>
            ))}
            {i.resolution && <Text type="success">{t('incident.resolutionText')} : {i.resolution}</Text>}
          </Space>
        ) }}
        locale={{ emptyText: t('incident.empty') }}
      />

      <Modal
        open={creation} title={t('incident.add')} onCancel={() => setCreation(false)}
        onOk={creer} confirmLoading={enCours} okText={t('actions.save')} cancelText={t('actions.cancel')} destroyOnClose
      >
        <Form form={formCreation} layout="vertical" initialValues={{ categorie: 'AUTRE', signaleLe: dayjs() }}>
          <Form.Item name="titre" label={t('incident.titleCol')} rules={[{ required: true, min: 3 }]}><Input maxLength={200} /></Form.Item>
          <Form.Item name="description" label={t('incident.description')} rules={[{ required: true, min: 3 }]}><Input.TextArea rows={3} maxLength={4000} /></Form.Item>
          <Form.Item name="categorie" label={t('incident.category')} rules={[{ required: true }]}>
            <Select options={CATEGORIES.map((c) => ({ value: c, label: t(`incident.categories.${c}`) }))} />
          </Form.Item>
          <Form.Item name="signaleLe" label={t('incident.receivedAt')} extra={t('incident.receivedAtHelp')} rules={[{ required: true }]}>
            <DatePicker showTime format="DD/MM/YYYY HH:mm" style={{ width: '100%' }} disabledDate={(d) => d.isAfter(dayjs(), 'day')} />
          </Form.Item>
          <Form.Item name="signalePar" label={t('incident.reportedBy')} extra={t('incident.reportedByHelp')} rules={[{ required: true, min: 2 }]}><Input maxLength={200} /></Form.Item>
        </Form>
      </Modal>

      <Modal
        open={!!action} title={action ? `${action.incident.reference} — ${t(`incident.actions.${action.type}`)}` : ''}
        onCancel={() => setAction(null)} onOk={executer} confirmLoading={enCours}
        okText={t('actions.confirm')} cancelText={t('actions.cancel')} destroyOnClose
      >
        <Form
          form={formAction} layout="vertical"
          initialValues={{ gravite: action?.type === 'reclasser' && action.incident.gravite !== 'CRITIQUE' ? 'CRITIQUE' : 'STANDARD' }}
        >
          {(action?.type === 'accuser' || action?.type === 'reclasser') && (
            <Form.Item name="gravite" label={t('incident.severity')} extra={t('incident.severityHelp')} rules={[{ required: true }]}>
              <Select options={(['CRITIQUE', 'STANDARD'] as const).map((g) => ({ value: g, label: t(`incident.severities.${g}`) }))} />
            </Form.Item>
          )}
          {action?.type === 'reclasser' && (
            <Form.Item name="motif" label={t('incident.reclassifyReason')} extra={t('incident.reclassifyHelp')} rules={[{ required: true, min: 10 }]}><Input.TextArea rows={3} maxLength={1000} /></Form.Item>
          )}
          {action?.type === 'transmettre' && (
            <Form.Item name="transmisA" label={t('incident.transmittedTo')} extra={t('incident.transmitHelp')} rules={[{ required: true, min: 2 }]}><Input maxLength={200} /></Form.Item>
          )}
          {action?.type === 'resoudre' && (
            <Form.Item name="resolution" label={t('incident.resolutionText')} rules={[{ required: true, min: 3 }]}><Input.TextArea rows={3} maxLength={4000} /></Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
}

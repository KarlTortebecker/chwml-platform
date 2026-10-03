import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Button, Card, Form, Grid, Input, Modal, Popconfirm, Select,
  Space, Table, Tag, Typography, message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { DeleteOutlined, LockOutlined, PlusOutlined } from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import dayjs from 'dayjs';
import { api } from '../lib/api';
import { libelleChamp } from '../components/DiffAvantApres';
import { BRAND } from '../theme/brand';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

type ModeGouvernance = 'DIRECT' | 'APPROBATION' | 'INTERDIT';
type EntiteCible = 'ASCP' | 'LOCALITE' | 'STRUCTURE_SANITAIRE';

interface Parametre {
  id: string;
  entiteType: EntiteCible;
  attribut: string;
  mode: ModeGouvernance;
  justification: string | null;
  updatedAt: string;
}

interface Reponse {
  parametres: Parametre[];
  verrouilles: string[];
  modeParDefaut: ModeGouvernance;
}

const COULEURS_MODE: Record<ModeGouvernance, string> = {
  DIRECT: 'green',
  APPROBATION: 'gold',
  INTERDIT: 'red',
};

const ORDRE_MODES: ModeGouvernance[] = ['DIRECT', 'APPROBATION', 'INTERDIT'];
const ORDRE_ENTITES: EntiteCible[] = ['ASCP', 'LOCALITE', 'STRUCTURE_SANITAIRE'];

/**
 * Administration du régime de gouvernance des attributs (§10 — Workflow).
 *
 * Le cahier des charges impose qu'une modification soit examinée « jusqu'au
 * niveau des attributs », sans dire lesquels : ce choix appartient au
 * MINSANTE, il est donc paramétré ici plutôt que figé dans le code. Le cas
 * d'usage type est le statut fonctionnel (§9 champ 58) — l'exiger en
 * approbation sécurise le registre, l'autoriser en direct laisse les équipes
 * terrain signaler un départ sans attendre.
 */
export function GouvernanceAdminPage() {
  const { t } = useTranslation('gouvernance');
  const screens = useBreakpoint();
  const isMobile = !screens.md;

  const MODES = ORDRE_MODES.map((value) => ({
    value,
    label: t(`mode.${value}.label`),
    couleur: COULEURS_MODE[value],
    aide: t(`mode.${value}.help`),
  }));
  const LIBELLE_ENTITE = Object.fromEntries(
    ORDRE_ENTITES.map((value) => [value, t(`entity.${value}`)]),
  ) as Record<EntiteCible, string>;
  const modeMeta = (mode: ModeGouvernance) =>
    MODES.find((m) => m.value === mode) ?? MODES[1];

  const [donnees, setDonnees] = useState<Reponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [modalOuverte, setModalOuverte] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [form] = Form.useForm();

  const charger = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data } = await api.get<Reponse>('/gouvernance/parametres');
      setDonnees(data);
    } catch {
      message.error(t('errors.load'));
      setDonnees(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const enregistrer = async () => {
    setEnCours(true);
    try {
      const vals = await form.validateFields();
      await api.put('/gouvernance/parametres', vals);
      message.success(t('messages.saved'));
      setModalOuverte(false);
      form.resetFields();
      charger();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      if (msg) message.error(msg);
    } finally {
      setEnCours(false);
    }
  };

  const supprimer = async (p: Parametre) => {
    try {
      await api.delete(`/gouvernance/parametres/${p.entiteType}/${p.attribut}`);
      message.success(t('messages.reverted', { field: libelleChamp(p.attribut) }));
      charger();
    } catch {
      message.error(t('errors.delete'));
    }
  };

  const colonnes: ColumnsType<Parametre> = [
    {
      title: t('table.attribute'),
      dataIndex: 'attribut',
      render: (attribut: string, p) => (
        <div>
          <Text strong style={{ fontSize: 13 }}>{libelleChamp(attribut)}</Text>
          <div style={{ fontSize: 12, color: '#6b7280' }}>
            {LIBELLE_ENTITE[p.entiteType]} · <code>{attribut}</code>
          </div>
        </div>
      ),
    },
    {
      title: t('table.regime'),
      dataIndex: 'mode',
      width: 150,
      render: (mode: ModeGouvernance) => {
        const meta = modeMeta(mode);
        return <Tag color={meta.couleur}>{meta.label}</Tag>;
      },
    },
    {
      title: t('table.justification'),
      dataIndex: 'justification',
      responsive: ['lg'],
      render: (j: string | null, p) => (
        <div style={{ fontSize: 12 }}>
          {j || <Text type="secondary">—</Text>}
          <div style={{ color: '#9ca3af' }}>
            {dayjs(p.updatedAt).format('DD/MM/YYYY HH:mm')}
          </div>
        </div>
      ),
    },
    {
      title: t('table.actions'),
      key: 'actions',
      width: 80,
      align: 'right',
      render: (_, p) => (
        <Popconfirm
          title={t('popconfirm.title')}
          description={t('popconfirm.description', {
            field: libelleChamp(p.attribut),
            mode: modeMeta(donnees?.modeParDefaut ?? 'APPROBATION').label.toLowerCase(),
          })}
          okText={t('common:actions.confirm')}
          cancelText={t('common:actions.cancel')}
          onConfirm={() => supprimer(p)}
        >
          <Button type="text" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <div style={{ paddingBottom: 40 }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between',
        alignItems: 'flex-start', gap: 12, marginBottom: 20, flexWrap: 'wrap',
      }}>
        <div>
          <Title level={3} style={{ margin: 0, fontSize: isMobile ? 20 : 24 }}>
            {t('title')}
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            {t('subtitle')}
          </Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => { form.resetFields(); setModalOuverte(true); }}
          style={{ background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }}
        >
          {t('defineRegime')}
        </Button>
      </div>

      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 20, borderRadius: 10 }}
        message={t('defaultRegimeAlert.message', {
          mode: modeMeta(donnees?.modeParDefaut ?? 'APPROBATION').label,
        })}
        description={t('defaultRegimeAlert.description')}
      />

      <Card
        style={{ borderRadius: 12, border: '1px solid #f3f4f6', marginBottom: 20 }}
        styles={{ body: { padding: isMobile ? 16 : 24 } }}
      >
        <Table<Parametre>
          dataSource={donnees?.parametres ?? []}
          columns={colonnes}
          rowKey="id"
          loading={isLoading}
          size="middle"
          pagination={false}
          scroll={{ x: 'max-content' }}
          locale={{ emptyText: t('table.empty') }}
        />
      </Card>

      <Card
        title={<span><LockOutlined /> {t('lockedCard.title')}</span>}
        style={{ borderRadius: 12, border: '1px solid #f3f4f6' }}
        styles={{ body: { padding: isMobile ? 16 : 24 } }}
      >
        <Text type="secondary" style={{ fontSize: 13, display: 'block', marginBottom: 12 }}>
          {t('lockedCard.description')}
        </Text>
        <Space wrap>
          {(donnees?.verrouilles ?? []).map((a) => (
            <Tag key={a} icon={<LockOutlined />} color="default">
              {libelleChamp(a)}
            </Tag>
          ))}
        </Space>
      </Card>

      <Modal
        title={t('modal.title')}
        open={modalOuverte}
        onCancel={() => setModalOuverte(false)}
        onOk={enregistrer}
        confirmLoading={enCours}
        okText={t('common:actions.save')}
        cancelText={t('common:actions.cancel')}
        okButtonProps={{ style: { background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre } }}
      >
        <Form form={form} layout="vertical" initialValues={{ entiteType: 'ASCP' }}>
          <Form.Item
            name="entiteType"
            label={t('modal.entityType')}
            rules={[{ required: true, message: t('modal.entityTypeRequired') }]}
          >
            <Select
              options={(Object.keys(LIBELLE_ENTITE) as EntiteCible[]).map((k) => ({
                value: k,
                label: LIBELLE_ENTITE[k],
              }))}
            />
          </Form.Item>
          <Form.Item
            name="attribut"
            label={t('modal.attribute')}
            extra={t('modal.attributeExtra')}
            rules={[{ required: true, message: t('modal.attributeRequired') }]}
          >
            <Input placeholder={t('modal.attributePlaceholder')} />
          </Form.Item>
          <Form.Item
            name="mode"
            label={t('modal.regime')}
            rules={[{ required: true, message: t('modal.regimeRequired') }]}
          >
            <Select
              options={MODES.map((m) => ({
                value: m.value,
                label: `${m.label} — ${m.aide}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="justification"
            label={t('modal.justification')}
            extra={t('modal.justificationExtra')}
          >
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

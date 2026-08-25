import { useCallback, useEffect, useState } from 'react';
import {
  Alert, Button, Card, Form, Grid, Input, Modal, Popconfirm, Select,
  Space, Table, Tag, Typography, message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { DeleteOutlined, LockOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { api } from '../lib/api';
import { libelleChamp } from '../components/DiffAvantApres';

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

const MODES: { value: ModeGouvernance; label: string; couleur: string; aide: string }[] = [
  {
    value: 'DIRECT',
    label: 'Direct',
    couleur: 'green',
    aide: "Modifiable sans approbation, même sur une fiche validée",
  },
  {
    value: 'APPROBATION',
    label: 'Approbation',
    couleur: 'gold',
    aide: 'Toute modification passe par une demande examinée',
  },
  {
    value: 'INTERDIT',
    label: 'Interdit',
    couleur: 'red',
    aide: 'Ni modification directe, ni demande de modification',
  },
];

const LIBELLE_ENTITE: Record<EntiteCible, string> = {
  ASCP: 'Fiche ASCp',
  LOCALITE: 'Localité',
  STRUCTURE_SANITAIRE: 'Structure sanitaire',
};

const modeMeta = (mode: ModeGouvernance) =>
  MODES.find((m) => m.value === mode) ?? MODES[1];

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
  const screens = useBreakpoint();
  const isMobile = !screens.md;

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
      message.error('Impossible de charger le paramétrage de gouvernance');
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
      message.success('Régime enregistré');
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
      message.success(`« ${libelleChamp(p.attribut)} » revient au régime par défaut`);
      charger();
    } catch {
      message.error('Suppression impossible');
    }
  };

  const colonnes: ColumnsType<Parametre> = [
    {
      title: 'Attribut',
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
      title: 'Régime',
      dataIndex: 'mode',
      width: 150,
      render: (mode: ModeGouvernance) => {
        const meta = modeMeta(mode);
        return <Tag color={meta.couleur}>{meta.label}</Tag>;
      },
    },
    {
      title: 'Justification',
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
      title: 'Actions',
      key: 'actions',
      width: 80,
      align: 'right',
      render: (_, p) => (
        <Popconfirm
          title="Revenir au régime par défaut ?"
          description={`« ${libelleChamp(p.attribut)} » repassera en ${modeMeta(donnees?.modeParDefaut ?? 'APPROBATION').label.toLowerCase()}.`}
          okText="Confirmer"
          cancelText="Annuler"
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
            Gouvernance des attributs
          </Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Cahier des charges §10 — quels champs se modifient directement,
            lesquels passent par une demande examinée
          </Text>
        </div>
        <Button
          type="primary"
          icon={<PlusOutlined />}
          onClick={() => { form.resetFields(); setModalOuverte(true); }}
          style={{ background: '#0d4f3c', borderColor: '#0d4f3c' }}
        >
          Définir un régime
        </Button>
      </div>

      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 20, borderRadius: 10 }}
        message={`Régime par défaut : ${modeMeta(donnees?.modeParDefaut ?? 'APPROBATION').label}`}
        description="Un attribut absent de cette liste suit le régime par défaut. Cette page ne contient donc que les exceptions décidées par le MINSANTE."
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
          locale={{ emptyText: 'Aucune exception — tous les attributs suivent le régime par défaut' }}
        />
      </Card>

      <Card
        title={<span><LockOutlined /> Attributs verrouillés</span>}
        style={{ borderRadius: 12, border: '1px solid #f3f4f6' }}
        styles={{ body: { padding: isMobile ? 16 : 24 } }}
      >
        <Text type="secondary" style={{ fontSize: 13, display: 'block', marginBottom: 12 }}>
          Ces attributs ne sont modifiables ni directement ni par demande, et
          leur régime ne peut pas être changé ici. Les rendre modifiables
          permettrait de valider une fiche ou de réécrire l'identifiant national
          sans détenir la permission correspondante.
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
        title="Définir le régime d'un attribut"
        open={modalOuverte}
        onCancel={() => setModalOuverte(false)}
        onOk={enregistrer}
        confirmLoading={enCours}
        okText="Enregistrer"
        cancelText="Annuler"
        okButtonProps={{ style: { background: '#0d4f3c', borderColor: '#0d4f3c' } }}
      >
        <Form form={form} layout="vertical" initialValues={{ entiteType: 'ASCP' }}>
          <Form.Item
            name="entiteType"
            label="Type d'entité"
            rules={[{ required: true, message: "Le type d'entité est requis" }]}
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
            label="Attribut (nom technique)"
            extra="Chemin de propriété, ex. statutFonctionnel ou adresse.region"
            rules={[{ required: true, message: "L'attribut est requis" }]}
          >
            <Input placeholder="statutFonctionnel" />
          </Form.Item>
          <Form.Item
            name="mode"
            label="Régime"
            rules={[{ required: true, message: 'Le régime est requis' }]}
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
            label="Justification"
            extra="Tracée pour l'audit : pourquoi ce champ échappe au régime par défaut"
          >
            <Input.TextArea rows={3} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

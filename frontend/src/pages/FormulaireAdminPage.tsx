import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Button, Card, Checkbox, Drawer, Form, Grid, Input, Modal, Popconfirm, Select, Space, Switch, Table, Tabs, Tag, Typography, message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, EditOutlined, PlusOutlined, StopOutlined, UndoOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { api } from '../lib/api';
import { useFormulaire } from '../store/formulaire.store';
import {
  type ChampBaseAdmin,
  type ChampFormulaire,
  CLE_ORGANISATION,
  LIBELLE_CHAMP_BASE,
  TRADUCTION_VALEURS_BASE,
  type SectionFormulaire,
  type TypeChamp,
  SECTIONS_FORMULAIRE,
  TYPES_CHAMP,
  cleDepuisLibelle,
  estListe,
} from '../utils/champsPersonnalises';

const { Title, Text } = Typography;
const { useBreakpoint } = Grid;

interface Version {
  numero: number;
  changement: string;
  motif: string | null;
  createdAt: string;
  auteur: string | null;
}

interface OptionForm {
  valeur?: string;
  libelle?: string;
  libelleEn?: string;
  /** Option déjà enregistrée : son code ne change plus. */
  existante?: boolean;
}

interface ValeursForm {
  libelle: string;
  libelleEn?: string;
  cle?: string;
  section: SectionFormulaire;
  type: TypeChamp;
  aide?: string;
  obligatoire: boolean;
  valeurUnique: boolean;
  reporting: boolean;
  options: OptionForm[];
  conditionCle?: string;
  conditionValeurs?: string[];
  motif?: string;
}

const TYPES_UNIQUES: TypeChamp[] = ['TEXTE', 'NOMBRE', 'DATE', 'LISTE'];

interface ValeursBase {
  libelle?: string;
  libelleEn?: string;
  aide?: string;
  obligatoire: boolean;
  masque: boolean;
  options: (OptionForm & { precision?: boolean })[];
}

function messageErreur(err: unknown, defaut: string): string {
  const m = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(m) ? m.join(' ; ') : (m ?? defaut);
}

export function FormulaireAdminPage() {
  const { t } = useTranslation('formulaire');
  const screens = useBreakpoint();
  const isMobile = !screens.md;
  const rechargerPublic = useFormulaire((e) => e.charger);

  const [champs, setChamps] = useState<ChampFormulaire[]>([]);
  const [version, setVersion] = useState(0);
  const [historique, setHistorique] = useState<Version[]>([]);
  const [chargement, setChargement] = useState(true);
  const [ouvert, setOuvert] = useState(false);
  const [edition, setEdition] = useState<ChampFormulaire | null>(null);
  const [enregistrement, setEnregistrement] = useState(false);
  const [instantane, setInstantane] = useState<{ numero: number; champs: Record<string, unknown>[] } | null>(null);
  const [cleModifiee, setCleModifiee] = useState(false);
  const [form] = Form.useForm<ValeursForm>();
  const [formBase] = Form.useForm<ValeursBase>();
  const { t: tAscp } = useTranslation('ascp');
  const [champsBase, setChampsBase] = useState<ChampBaseAdmin[]>([]);
  const [editionBase, setEditionBase] = useState<ChampBaseAdmin | null>(null);
  const [enregistrementBase, setEnregistrementBase] = useState(false);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const [admin, versions, base] = await Promise.all([
        api.get<{ version: number; champs: ChampFormulaire[] }>('/formulaire/admin'),
        api.get<Version[]>('/formulaire/versions'),
        api.get<{ champs: ChampBaseAdmin[] }>('/formulaire/base'),
      ]);
      setChampsBase(base.data.champs);
      setChamps(admin.data.champs);
      setVersion(admin.data.version);
      setHistorique(versions.data);
    } catch (err) {
      message.error(messageErreur(err, t('admin.messages.error')));
    } finally {
      setChargement(false);
    }
  }, [t]);

  useEffect(() => { void charger(); }, [charger]);

  /** Après une modification : recharge l'écran et la définition que voient les autres écrans. */
  const apresModification = async (texte: string) => {
    message.success(texte);
    await Promise.all([charger(), rechargerPublic()]);
  };

  const ouvrir = (champ: ChampFormulaire | null) => {
    setEdition(champ);
    setCleModifiee(false);
    form.resetFields();
    if (champ) {
      form.setFieldsValue({
        libelle: champ.libelle,
        libelleEn: champ.libelleEn ?? undefined,
        cle: champ.cle,
        section: champ.section,
        type: champ.type,
        aide: champ.aide ?? undefined,
        obligatoire: champ.obligatoire,
        valeurUnique: champ.valeurUnique,
        reporting: champ.reporting,
        options: champ.options.map((o) => ({ ...o, libelleEn: o.libelleEn ?? undefined, existante: true })),
        conditionCle: champ.condition?.cle,
        conditionValeurs: champ.condition?.valeurs,
      });
    } else {
      form.setFieldsValue({
        section: 'SUIVI', type: 'TEXTE', obligatoire: false, valeurUnique: false, reporting: false, options: [],
      });
    }
    setOuvert(true);
  };

  const enregistrer = async () => {
    const v = await form.validateFields();
    const options = estListe(v.type)
      ? (v.options ?? []).map((o) => ({
          valeur: o.valeur || cleDepuisLibelle(o.libelle ?? ''),
          libelle: (o.libelle ?? '').trim(),
          ...(o.libelleEn?.trim() ? { libelleEn: o.libelleEn.trim() } : {}),
        }))
      : [];
    const condition = v.conditionCle && v.conditionValeurs?.length
      ? { cle: v.conditionCle, valeurs: v.conditionValeurs }
      : null;
    const commun = {
      libelle: v.libelle.trim(),
      libelleEn: v.libelleEn?.trim() || null,
      aide: v.aide?.trim() || null,
      section: v.section,
      obligatoire: v.obligatoire,
      valeurUnique: TYPES_UNIQUES.includes(v.type) ? v.valeurUnique : false,
      reporting: v.reporting,
      options,
      condition,
      motif: v.motif?.trim() || undefined,
    };
    setEnregistrement(true);
    try {
      if (edition) {
        await api.patch(`/formulaire/champs/${edition.id}`, commun);
        setOuvert(false);
        await apresModification(t('admin.messages.updated'));
      } else {
        await api.post('/formulaire/champs', { ...commun, cle: v.cle, type: v.type });
        setOuvert(false);
        await apresModification(t('admin.messages.created'));
      }
    } catch (err) {
      message.error(messageErreur(err, t('admin.messages.error')));
    } finally {
      setEnregistrement(false);
    }
  };

  const activer = async (champ: ChampFormulaire, actif: boolean) => {
    try {
      await api.patch(`/formulaire/champs/${champ.id}/activation`, { actif });
      await apresModification(actif ? t('admin.messages.activated') : t('admin.messages.deactivated'));
    } catch (err) {
      message.error(messageErreur(err, t('admin.messages.error')));
    }
  };

  const deplacer = async (section: SectionFormulaire, index: number, sens: -1 | 1) => {
    const liste = champs.filter((c) => c.section === section);
    const cible = index + sens;
    if (cible < 0 || cible >= liste.length) return;
    const ids = liste.map((c) => c.id);
    [ids[index], ids[cible]] = [ids[cible], ids[index]];
    try {
      await api.put('/formulaire/ordre', { ids });
      await apresModification(t('admin.messages.reordered'));
    } catch (err) {
      message.error(messageErreur(err, t('admin.messages.error')));
    }
  };

  const libelleDefautBase = (cle: string) => tAscp(LIBELLE_CHAMP_BASE[cle] ?? cle, cle);

  const ouvrirBase = (champ: ChampBaseAdmin) => {
    setEditionBase(champ);
    formBase.resetFields();
    const c = champ.config;
    formBase.setFieldsValue({
      libelle: c?.libelle ?? undefined,
      libelleEn: c?.libelleEn ?? undefined,
      aide: c?.aide ?? undefined,
      obligatoire: c?.obligatoire === true,
      masque: c?.masque === true,
      options: (c?.options ?? []).map((o) => ({ ...o, libelleEn: o.libelleEn ?? undefined, existante: true })),
    });
  };

  const enregistrerBase = async () => {
    if (!editionBase) return;
    const v = await formBase.validateFields();
    const options = (v.options ?? []).map((o) => ({
      valeur: o.valeur || (o.libelle ?? '').trim(),
      libelle: (o.libelle ?? '').trim(),
      ...(o.libelleEn?.trim() ? { libelleEn: o.libelleEn.trim() } : {}),
      ...(o.precision ? { precision: true } : {}),
    }));
    setEnregistrementBase(true);
    try {
      await api.put(`/formulaire/base/${editionBase.cle}`, {
        libelle: v.libelle?.trim() || null,
        libelleEn: v.libelleEn?.trim() || null,
        aide: v.aide?.trim() || null,
        // « Obligatoire » décoché = comportement d'origine (jamais obligatoire).
        obligatoire: v.obligatoire ? true : null,
        masque: v.masque,
        options: editionBase.listePossible ? options : undefined,
      });
      setEditionBase(null);
      await apresModification(t('base.messages.saved'));
    } catch (err) {
      message.error(messageErreur(err, t('admin.messages.error')));
    } finally {
      setEnregistrementBase(false);
    }
  };

  const reinitialiserBase = async (champ: ChampBaseAdmin) => {
    try {
      await api.delete(`/formulaire/base/${champ.cle}`);
      await apresModification(t('base.messages.reset'));
    } catch (err) {
      message.error(messageErreur(err, t('admin.messages.error')));
    }
  };

  const voirVersion = async (numero: number) => {
    try {
      const { data } = await api.get<{ definition: Record<string, unknown>[] }>(`/formulaire/versions/${numero}`);
      setInstantane({ numero, champs: data.definition });
    } catch (err) {
      message.error(messageErreur(err, t('admin.messages.error')));
    }
  };

  const typeForm = Form.useWatch('type', form);
  const conditionCle = Form.useWatch('conditionCle', form);
  const libelleForm = Form.useWatch('libelle', form);

  // Création : l'identifiant se propose depuis le libellé tant qu'on ne l'a pas retouché.
  useEffect(() => {
    if (!edition && !cleModifiee && libelleForm !== undefined)
      form.setFieldValue('cle', cleDepuisLibelle(libelleForm));
  }, [libelleForm, edition, cleModifiee, form]);

  /** Champs dont la valeur peut commander l'affichage d'un autre : champs ajoutés, puis champs de base. */
  const candidatsCondition = useMemo(() => {
    const oui = [{ value: 'true', label: t('admin.form.yes') }, { value: 'false', label: t('admin.form.no') }];
    const ajoutes = champs
      .filter((c) => c.actif && c.id !== edition?.id && (estListe(c.type) || c.type === 'OUI_NON'))
      .map((c) => ({
        cle: c.cle,
        label: c.libelle,
        groupe: 'custom' as const,
        valeurs: c.type === 'OUI_NON' ? oui : c.options.map((o) => ({ value: o.valeur, label: o.libelle })),
      }));
    const base = champsBase
      .filter((c) => c.valeursCondition)
      .map((c) => {
        const prefixe = TRADUCTION_VALEURS_BASE[c.cle];
        const liste = c.config?.options;
        return {
          cle: c.cle,
          label: c.config?.libelle ?? libelleDefautBase(c.cle),
          groupe: 'base' as const,
          valeurs: (c.valeursCondition ?? []).map((v) => ({
            value: v,
            label:
              c.nature === 'booleen'
                ? v === 'true' ? t('admin.form.yes') : t('admin.form.no')
                : liste?.find((o) => o.valeur === v)?.libelle ?? (prefixe ? tAscp(`${prefixe}.${v}`, v) : v),
          })),
        };
      });
    return [...ajoutes, ...base];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [champs, champsBase, edition, t, tAscp]);
  const champCondition = candidatsCondition.find((c) => c.cle === conditionCle);
  const valeursCondition = champCondition?.valeurs ?? [];

  const colonnes = (section: SectionFormulaire, liste: ChampFormulaire[]): ColumnsType<ChampFormulaire> => [
    {
      title: t('admin.columns.label'),
      dataIndex: 'libelle',
      render: (_: string, c) => (
        <div style={{ opacity: c.actif ? 1 : 0.55 }}>
          <Text strong>{c.libelle}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>{c.cle}</Text>
        </div>
      ),
    },
    { title: t('admin.columns.type'), dataIndex: 'type', width: 190, render: (ty: TypeChamp) => t(`admin.types.${ty}`) },
    {
      title: t('admin.columns.flags'),
      width: 260,
      render: (_: unknown, c) => (
        <Space size={[4, 4]} wrap>
          {c.obligatoire && <Tag color="red">{t('admin.flags.required')}</Tag>}
          {c.valeurUnique && <Tag color="purple">{t('admin.flags.unique')}</Tag>}
          {c.reporting && <Tag color="blue">{t('admin.flags.reporting')}</Tag>}
          {c.condition && <Tag color="gold">{t('admin.flags.condition')}</Tag>}
        </Space>
      ),
    },
    {
      title: t('admin.columns.status'),
      dataIndex: 'actif',
      width: 120,
      render: (a: boolean) => <Tag color={a ? 'green' : 'default'}>{a ? t('admin.status.active') : t('admin.status.inactive')}</Tag>,
    },
    {
      title: t('admin.columns.actions'),
      width: 210,
      render: (_: unknown, c) => {
        const index = liste.findIndex((x) => x.id === c.id);
        return (
          <Space size={4}>
            <Button size="small" type="text" icon={<ArrowUpOutlined />} title={t('admin.actions.moveUp')} disabled={index === 0} onClick={() => deplacer(section, index, -1)} />
            <Button size="small" type="text" icon={<ArrowDownOutlined />} title={t('admin.actions.moveDown')} disabled={index === liste.length - 1} onClick={() => deplacer(section, index, 1)} />
            <Button size="small" icon={<EditOutlined />} onClick={() => ouvrir(c)}>{isMobile ? '' : t('admin.actions.edit')}</Button>
            {c.actif ? (
              <Popconfirm
                title={t('admin.actions.confirmDeactivate')}
                description={t('admin.actions.confirmDeactivateText')}
                okText={t('admin.actions.deactivate')}
                cancelText={t('admin.actions.cancel')}
                onConfirm={() => activer(c, false)}
              >
                <Button size="small" danger icon={<StopOutlined />} title={t('admin.actions.deactivate')} />
              </Popconfirm>
            ) : (
              <Button size="small" icon={<UndoOutlined />} onClick={() => activer(c, true)}>{isMobile ? '' : t('admin.actions.activate')}</Button>
            )}
          </Space>
        );
      },
    },
  ];

  const colonnesBase: ColumnsType<ChampBaseAdmin> = [
    {
      title: t('base.columns.label'),
      render: (_: unknown, c) => (
        <div>
          <Text strong>{c.config?.libelle ?? libelleDefautBase(c.cle)}</Text>
          <br />
          <Text type="secondary" style={{ fontSize: 12 }}>{c.cle}</Text>
        </div>
      ),
    },
    { title: t('base.columns.nature'), dataIndex: 'nature', width: 170, render: (n: string) => t(`base.nature.${n}`) },
    {
      title: t('base.columns.settings'),
      render: (_: unknown, c) => {
        if (c.verrouille) return <Tag color="default">{t('base.flags.protected')}</Tag>;
        const k = c.config;
        const reglages = !!k && (k.libelle || k.libelleEn || k.aide || k.obligatoire || k.masque || k.options?.length);
        return (
          <Space size={[4, 4]} wrap>
            {!reglages && <Text type="secondary">{t('base.flags.default')}</Text>}
            {k?.libelle && <Tag color="gold">{t('base.flags.renamed')}</Tag>}
            {k?.obligatoire && <Tag color="red">{t('base.flags.required')}</Tag>}
            {k?.masque && <Tag>{t('base.flags.hidden')}</Tag>}
            {!!k?.options?.length && <Tag color="blue">{t('base.flags.list', { n: k.options.length })}</Tag>}
          </Space>
        );
      },
    },
    {
      title: t('admin.columns.actions'),
      width: 220,
      render: (_: unknown, c) =>
        c.verrouille ? null : (
          <Space size={4}>
            <Button size="small" icon={<EditOutlined />} onClick={() => ouvrirBase(c)}>{t('base.actions.configure')}</Button>
            {c.config && (
              <Popconfirm
                title={t('base.actions.confirmReset')}
                okText={t('base.actions.reset')}
                cancelText={t('admin.actions.cancel')}
                onConfirm={() => reinitialiserBase(c)}
              >
                <Button size="small" icon={<UndoOutlined />}>{isMobile ? '' : t('base.actions.reset')}</Button>
              </Popconfirm>
            )}
          </Space>
        ),
    },
  ];

  const colonnesHistorique: ColumnsType<Version> = [
    { title: t('admin.history.version'), dataIndex: 'numero', width: 90, render: (n: number) => <Tag color="gold">v{n}</Tag> },
    { title: t('admin.history.date'), dataIndex: 'createdAt', width: 160, render: (d: string) => dayjs(d).format('DD/MM/YYYY HH:mm') },
    { title: t('admin.history.author'), dataIndex: 'auteur', width: 180, render: (a: string | null) => a ?? '—' },
    { title: t('admin.history.change'), dataIndex: 'changement' },
    { title: t('admin.history.reason'), dataIndex: 'motif', render: (m: string | null) => m ?? '—' },
    { title: '', width: 150, render: (_: unknown, v) => <Button size="small" onClick={() => voirVersion(v.numero)}>{t('admin.history.view')}</Button> },
  ];

  const parSection = (section: SectionFormulaire) => champs.filter((c) => c.section === section);

  return (
    <div>
      <Space align="start" style={{ width: '100%', justifyContent: 'space-between' }} wrap>
        <div>
          <Title level={isMobile ? 4 : 3} style={{ marginBottom: 4 }}>
            {t('admin.title')} <Tag color="gold" style={{ verticalAlign: 'middle' }}>{t('admin.version', { numero: version })}</Tag>
          </Title>
          <Text type="secondary">{t('admin.subtitle')}</Text>
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => ouvrir(null)}>{t('admin.add')}</Button>
      </Space>

      <Alert type="info" showIcon style={{ margin: '16px 0' }} message={t('admin.locked')} />

      <Tabs
        items={[
          {
            key: 'champs',
            label: t('admin.tabs.fields'),
            children: (
              <Space direction="vertical" size={16} style={{ width: '100%' }}>
                {SECTIONS_FORMULAIRE.map((section) => {
                  const liste = parSection(section);
                  return (
                    <Card key={section} size="small" title={t(`admin.sections.${section}`)} styles={{ body: { padding: 0 } }}>
                      <Table<ChampFormulaire>
                        size="small"
                        rowKey="id"
                        loading={chargement}
                        columns={colonnes(section, liste)}
                        dataSource={liste}
                        pagination={false}
                        locale={{ emptyText: t('admin.empty') }}
                        scroll={isMobile ? { x: 'max-content' } : undefined}
                      />
                    </Card>
                  );
                })}
              </Space>
            ),
          },
          {
            key: 'base',
            label: t('base.tab'),
            children: (
              <Space direction="vertical" size={16} style={{ width: '100%' }}>
                <Alert type="info" showIcon message={t('base.intro')} />
                {SECTIONS_FORMULAIRE.map((section) => {
                  const liste = champsBase.filter((c) => c.section === section);
                  if (!liste.length) return null;
                  return (
                    <Card key={section} size="small" title={t(`admin.sections.${section}`)} styles={{ body: { padding: 0 } }}>
                      <Table<ChampBaseAdmin>
                        size="small"
                        rowKey="cle"
                        loading={chargement}
                        columns={colonnesBase}
                        dataSource={liste}
                        pagination={false}
                        scroll={isMobile ? { x: 'max-content' } : undefined}
                      />
                    </Card>
                  );
                })}
              </Space>
            ),
          },
          {
            key: 'historique',
            label: `${t('admin.tabs.history')} (${historique.length})`,
            children: (
              <Table<Version>
                size="small"
                rowKey="numero"
                loading={chargement}
                columns={colonnesHistorique}
                dataSource={historique}
                pagination={{ pageSize: 15, showSizeChanger: false }}
                locale={{ emptyText: t('admin.history.empty') }}
                scroll={isMobile ? { x: 'max-content' } : undefined}
              />
            ),
          },
        ]}
      />

      <Drawer
        open={ouvert}
        onClose={() => setOuvert(false)}
        width={isMobile ? '100%' : 560}
        title={edition ? t('admin.form.editTitle') : t('admin.form.createTitle')}
        destroyOnClose
        extra={
          <Space>
            <Button onClick={() => setOuvert(false)}>{t('admin.actions.cancel')}</Button>
            <Button type="primary" loading={enregistrement} onClick={enregistrer}>{t('admin.actions.save')}</Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item name="libelle" label={t('admin.form.label')} rules={[{ required: true, message: t('admin.messages.labelRequired') }]}>
            <Input maxLength={150} />
          </Form.Item>
          <Form.Item name="libelleEn" label={t('admin.form.labelEn')}>
            <Input maxLength={150} />
          </Form.Item>
          <Form.Item
            name="cle"
            label={t('admin.form.key')}
            extra={t('admin.form.keyHelp')}
            rules={[{ required: true, message: t('admin.messages.keyRequired') }]}
          >
            <Input maxLength={40} disabled={!!edition} onChange={() => setCleModifiee(true)} />
          </Form.Item>
          <Space size={16} style={{ width: '100%' }} wrap>
            <Form.Item name="section" label={t('admin.form.section')} style={{ minWidth: 220 }}>
              <Select options={SECTIONS_FORMULAIRE.map((s) => ({ value: s, label: t(`admin.sections.${s}`) }))} />
            </Form.Item>
            <Form.Item name="type" label={t('admin.form.type')} extra={edition ? t('admin.form.typeLocked') : undefined} style={{ minWidth: 220 }}>
              <Select disabled={!!edition} options={TYPES_CHAMP.map((ty) => ({ value: ty, label: t(`admin.types.${ty}`) }))} />
            </Form.Item>
          </Space>
          <Form.Item name="aide" label={t('admin.form.help')}>
            <Input maxLength={300} />
          </Form.Item>

          {typeForm && estListe(typeForm) && (
            <Form.Item label={t('admin.form.options')} required>
              <Form.List name="options" rules={[{ validator: async (_, v) => { if (!v?.length) throw new Error(t('admin.messages.optionsRequired')); } }]}>
                {(fields, { add, remove }, { errors }) => (
                  <>
                    {fields.map((f) => {
                      const existante = form.getFieldValue(['options', f.name, 'existante']) as boolean | undefined;
                      return (
                        <Space key={f.key} align="start" style={{ display: 'flex', marginBottom: 8 }} wrap>
                          <Form.Item name={[f.name, 'libelle']} rules={[{ required: true, message: t('admin.messages.labelRequired') }]} style={{ marginBottom: 0 }}>
                            <Input placeholder={t('admin.form.optionLabel')} style={{ width: 170 }} />
                          </Form.Item>
                          <Form.Item name={[f.name, 'libelleEn']} style={{ marginBottom: 0 }}>
                            <Input placeholder={t('admin.form.optionLabelEn')} style={{ width: 150 }} />
                          </Form.Item>
                          <Form.Item name={[f.name, 'valeur']} style={{ marginBottom: 0 }}>
                            <Input placeholder={t('admin.form.optionCode')} style={{ width: 110 }} disabled={existante} title={existante ? t('admin.form.optionLocked') : undefined} />
                          </Form.Item>
                          <Button type="text" danger icon={<DeleteOutlined />} onClick={() => remove(f.name)} />
                        </Space>
                      );
                    })}
                    <Form.ErrorList errors={errors} />
                    <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({})} block>{t('admin.form.addOption')}</Button>
                  </>
                )}
              </Form.List>
            </Form.Item>
          )}

          <Form.Item name="obligatoire" label={t('admin.form.required')} extra={t('admin.form.requiredHelp')} valuePropName="checked">
            <Switch />
          </Form.Item>
          {typeForm && TYPES_UNIQUES.includes(typeForm) && (
            <Form.Item name="valeurUnique" label={t('admin.form.unique')} extra={t('admin.form.uniqueHelp')} valuePropName="checked">
              <Switch />
            </Form.Item>
          )}
          <Form.Item name="reporting" label={t('admin.form.reporting')} extra={t('admin.form.reportingHelp')} valuePropName="checked">
            <Switch />
          </Form.Item>

          <Card size="small" title={t('admin.form.condition')} style={{ marginBottom: 16 }}>
            <Form.Item name="conditionCle" label={t('admin.form.conditionField')}>
              <Select
                allowClear
                placeholder={t('admin.form.conditionNone')}
                options={[
                  { label: t('admin.form.conditionGroupCustom'), options: candidatsCondition.filter((c) => c.groupe === 'custom').map((c) => ({ value: c.cle, label: c.label })) },
                  { label: t('admin.form.conditionGroupBase'), options: candidatsCondition.filter((c) => c.groupe === 'base').map((c) => ({ value: c.cle, label: c.label })) },
                ].filter((g) => g.options.length)}
                onChange={() => form.setFieldValue('conditionValeurs', undefined)}
              />
            </Form.Item>
            {conditionCle && (
              <Form.Item name="conditionValeurs" label={t('admin.form.conditionValues')}>
                <Select mode="multiple" options={valeursCondition} />
              </Form.Item>
            )}
          </Card>

          <Form.Item name="motif" label={t('admin.form.reason')}>
            <Input.TextArea rows={2} maxLength={2000} />
          </Form.Item>
        </Form>
      </Drawer>

      <Drawer
        open={!!editionBase}
        onClose={() => setEditionBase(null)}
        width={isMobile ? '100%' : 560}
        title={editionBase ? `${t('base.form.title')} — ${editionBase.config?.libelle ?? libelleDefautBase(editionBase.cle)}` : ''}
        destroyOnClose
        extra={
          <Space>
            <Button onClick={() => setEditionBase(null)}>{t('admin.actions.cancel')}</Button>
            <Button type="primary" loading={enregistrementBase} onClick={enregistrerBase}>{t('admin.actions.save')}</Button>
          </Space>
        }
      >
        {editionBase && (
          <Form form={formBase} layout="vertical" requiredMark={false}>
            <Form.Item
              name="libelle"
              label={t('base.form.label')}
              extra={t('base.form.defaultLabel', { label: libelleDefautBase(editionBase.cle) })}
            >
              <Input maxLength={150} placeholder={libelleDefautBase(editionBase.cle)} />
            </Form.Item>
            <Form.Item name="libelleEn" label={t('base.form.labelEn')}>
              <Input maxLength={150} />
            </Form.Item>
            <Form.Item name="aide" label={t('base.form.help')}>
              <Input maxLength={300} />
            </Form.Item>
            <Form.Item
              name="obligatoire"
              label={t('base.form.required')}
              extra={editionBase.nature === 'booleen' ? t('base.form.requiredNever') : t('base.form.requiredHelp')}
              valuePropName="checked"
            >
              <Switch disabled={editionBase.nature === 'booleen'} />
            </Form.Item>
            <Form.Item name="masque" label={t('base.form.hidden')} extra={t('base.form.hiddenHelp')} valuePropName="checked">
              <Switch />
            </Form.Item>
            {editionBase.listePossible ? (
              <Form.Item label={t('base.form.options')} extra={t('base.form.optionsHelp')}>
                <Form.List name="options">
                  {(fields, { add, remove }) => (
                    <>
                      {fields.map((f) => {
                        const existante = formBase.getFieldValue(['options', f.name, 'existante']) as boolean | undefined;
                        return (
                          <Space key={f.key} align="start" style={{ display: 'flex', marginBottom: 8 }} wrap>
                            <Form.Item name={[f.name, 'libelle']} rules={[{ required: true, message: t('admin.messages.labelRequired') }]} style={{ marginBottom: 0 }}>
                              <Input placeholder={t('admin.form.optionLabel')} style={{ width: 180 }} />
                            </Form.Item>
                            <Form.Item name={[f.name, 'libelleEn']} style={{ marginBottom: 0 }}>
                              <Input placeholder={t('admin.form.optionLabelEn')} style={{ width: 150 }} />
                            </Form.Item>
                            <Form.Item name={[f.name, 'valeur']} style={{ marginBottom: 0 }}>
                              <Input placeholder={t('admin.form.optionCode')} style={{ width: 120 }} disabled={existante} title={existante ? t('admin.form.optionLocked') : undefined} />
                            </Form.Item>
                            {editionBase.cle === CLE_ORGANISATION && (
                              <Form.Item name={[f.name, 'precision']} valuePropName="checked" style={{ marginBottom: 0 }}>
                                <Checkbox title={t('base.form.precisionHelp')}>{t('base.form.precision')}</Checkbox>
                              </Form.Item>
                            )}
                            <Button type="text" danger icon={<DeleteOutlined />} onClick={() => remove(f.name)} />
                          </Space>
                        );
                      })}
                      <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({})} block>{t('admin.form.addOption')}</Button>
                    </>
                  )}
                </Form.List>
              </Form.Item>
            ) : (
              <Text type="secondary">{t('base.form.optionNotAllowed')}</Text>
            )}
          </Form>
        )}
      </Drawer>

      <Modal
        open={!!instantane}
        onCancel={() => setInstantane(null)}
        footer={null}
        width={isMobile ? '100%' : 760}
        title={instantane ? t('admin.history.snapshot', { numero: instantane.numero }) : ''}
      >
        <Table
          size="small"
          rowKey="cle"
          pagination={false}
          dataSource={instantane?.champs ?? []}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: t('admin.columns.label'), render: (_: unknown, c: Record<string, unknown>) => `${String(c.libelle)}` },
            { title: t('admin.columns.key'), dataIndex: 'cle' },
            { title: t('admin.columns.type'), render: (_: unknown, c: Record<string, unknown>) => t(`admin.types.${String(c.type)}`) },
            { title: t('admin.columns.status'), render: (_: unknown, c: Record<string, unknown>) => (c.actif ? t('admin.status.active') : t('admin.status.inactive')) },
          ]}
        />
      </Modal>
    </div>
  );
}

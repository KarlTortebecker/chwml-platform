import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Form, Input, Button, Select, DatePicker, Steps, Card,
  Row, Col, Typography, Checkbox, InputNumber, message, Space,
} from 'antd';
import { ArrowLeftOutlined, ArrowRightOutlined, SaveOutlined } from '@ant-design/icons';
import { useAgentsStore } from '../store/agents.store';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;

// Enums mirroring backend
const SEXE = [{ value: 'MASCULIN', label: 'Masculin' }, { value: 'FEMININ', label: 'Féminin' }];
const STATUT_MATRIMONIAL = [
  { value: 'CELIBATAIRE', label: 'Célibataire' },
  { value: 'MARIE', label: 'Marié(e)' },
  { value: 'MARIAGE_COUTUMIER', label: 'Mariage coutumier' },
  { value: 'UNION_LIBRE', label: 'Union libre' },
  { value: 'DIVORCE', label: 'Divorcé(e)' },
  { value: 'SEPARE', label: 'Séparé(e)' },
  { value: 'VEUF', label: 'Veuf/Veuve' },
];
const CONDITION_PHYSIQUE = [
  { value: 'NORMAL', label: 'Normal' },
  { value: 'HANDICAPE', label: 'Handicapé(e)' },
];
const STATUT_ASC = [
  { value: 'ACTIF', label: 'Actif' },
  { value: 'INACTIF', label: 'Inactif' },
  { value: 'DECEDE', label: 'Décédé(e)' },
];
const NIVEAU_SCOLAIRE = [
  { value: 'NON_SCOLARISE', label: 'Non scolarisé' },
  { value: 'CEPE', label: 'CEPE' },
  { value: 'BEPC', label: 'BEPC' },
  { value: 'PROBATOIRE', label: 'Probatoire' },
  { value: 'BACCALAUREAT', label: 'Baccalauréat' },
  { value: 'BTS', label: 'BTS' },
  { value: 'LICENCE', label: 'Licence' },
  { value: 'MAITRISE', label: 'Maîtrise' },
  { value: 'DOCTORAT', label: 'Doctorat' },
];
const COMPETENCES_INFORMATIQUES = [
  'Traitement de texte', 'Tableur', 'Présentation', 'Messagerie électronique',
  'Internet', 'Application mobile', 'Logiciel DHIS2',
];
const REGIONS = [
  'Adamaoua', 'Centre', 'Est', 'Extrême-Nord', 'Littoral',
  'Nord', 'Nord-Ouest', 'Ouest', 'Sud', 'Sud-Ouest',
];

const STEPS = [
  { title: 'Identification', description: 'État civil & contact' },
  { title: 'Localisation', description: 'Adresse & FOSA' },
  { title: 'Background', description: 'Formation & métier' },
  { title: 'Statut', description: 'Situation fonctionnelle' },
];

const labelStyle: React.CSSProperties = { fontWeight: 600, fontSize: 13 };

export function AgentFormPage() {
  const navigate = useNavigate();
  const { createAgent } = useAgentsStore();
  const [form] = Form.useForm();
  const [current, setCurrent] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [allValues, setAllValues] = useState<Record<string, unknown>>({});

  const save = (vals: Record<string, unknown>) =>
    setAllValues((prev) => ({ ...prev, ...vals }));

  const nextStep = async () => {
    try {
      const vals = await form.validateFields();
      save(vals);
      setCurrent((c) => c + 1);
    } catch {
      // validation errors shown by Ant Design
    }
  };

  const prevStep = () => {
    save(form.getFieldsValue());
    setCurrent((c) => c - 1);
  };

  const onFinish = async () => {
    try {
      const lastVals = await form.validateFields();
      const merged = { ...allValues, ...lastVals };

      // Transform DatePicker values to ISO strings
      const dateFields = ['dateNaissance', 'dateDelivranceCNI', 'dateEffetStatut'];
      for (const f of dateFields) {
        if (merged[f] && dayjs.isDayjs(merged[f])) {
          merged[f] = (merged[f] as ReturnType<typeof dayjs>).format('YYYY-MM-DD');
        }
      }

      // Nest adresse and backgroundProfessionnel sub-objects
      const dto: Record<string, unknown> = {};
      const adresse: Record<string, unknown> = {};
      const bg: Record<string, unknown> = {};

      for (const [k, v] of Object.entries(merged)) {
        if (k.startsWith('adresse_')) {
          adresse[k.replace('adresse_', '')] = v;
        } else if (k.startsWith('bg_')) {
          bg[k.replace('bg_', '')] = v;
        } else {
          dto[k] = v;
        }
      }
      if (Object.keys(adresse).length) dto.adresse = adresse;
      if (Object.keys(bg).length) dto.backgroundProfessionnel = bg;

      setIsSubmitting(true);
      const created = await createAgent(dto);
      message.success('ASCp créé avec succès');
      navigate(`/agents/${created.id}`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      message.error(msg ?? 'Erreur lors de la création');
    } finally {
      setIsSubmitting(false);
    }
  };

  const sectionProps = {
    style: { borderRadius: 12, border: '1px solid #f3f4f6' },
    styles: { body: { padding: '28px 32px' } },
  };

  const sections = [
    /* ── Section 0 : Identification ──────────────────────────────── */
    <Card key="ident" {...sectionProps}>
      <Row gutter={[20, 4]}>
        <Col xs={24} md={12}>
          <Form.Item
            name="nomComplet"
            label={<span style={labelStyle}>Nom complet *</span>}
            rules={[{ required: true, message: 'Le nom complet est requis' }]}
          >
            <Input placeholder="NOM Prénom" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="prenom" label={<span style={labelStyle}>Prénom usuel</span>}>
            <Input placeholder="Prénom" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="petitNomLocal" label={<span style={labelStyle}>Petit nom local</span>}>
            <Input placeholder="Surnom ou nom local" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="sexe" label={<span style={labelStyle}>Sexe</span>}>
            <Select placeholder="Sexe" size="large">
              {SEXE.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="dateNaissance" label={<span style={labelStyle}>Date de naissance</span>}>
            <DatePicker style={{ width: '100%', borderRadius: 8 }} size="large" format="DD/MM/YYYY" placeholder="JJ/MM/AAAA" />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="villeNaissance" label={<span style={labelStyle}>Ville de naissance</span>}>
            <Input placeholder="Ville" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="regionNaissance" label={<span style={labelStyle}>Région de naissance</span>}>
            <Select placeholder="Région" size="large" allowClear>
              {REGIONS.map((r) => <Option key={r} value={r}>{r}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="nomMere" label={<span style={labelStyle}>Nom de la mère</span>}>
            <Input placeholder="Nom complet de la mère" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="regionOrigineDuPere" label={<span style={labelStyle}>Région d'origine du père</span>}>
            <Select placeholder="Région" size="large" allowClear>
              {REGIONS.map((r) => <Option key={r} value={r}>{r}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="statutMatrimonial" label={<span style={labelStyle}>Statut matrimonial</span>}>
            <Select placeholder="Situation" size="large">
              {STATUT_MATRIMONIAL.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="nombreEnfants" label={<span style={labelStyle}>Nombre d'enfants</span>}>
            <InputNumber min={0} style={{ width: '100%' }} size="large" />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="conditionPhysique" label={<span style={labelStyle}>Condition physique</span>}>
            <Select placeholder="Condition" size="large">
              {CONDITION_PHYSIQUE.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="telephone" label={<span style={labelStyle}>Téléphone principal</span>}
            rules={[{ pattern: /^[0-9+\s()-]{8,20}$/, message: 'Format invalide' }]}>
            <Input placeholder="+237 6XX XXX XXX" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="telephoneSecondaire" label={<span style={labelStyle}>Téléphone secondaire</span>}>
            <Input placeholder="+237 6XX XXX XXX" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="email" label={<span style={labelStyle}>Email</span>}
            rules={[{ type: 'email', message: 'Email invalide' }]}>
            <Input placeholder="exemple@email.com" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="numeroCNI" label={<span style={labelStyle}>Numéro CNI</span>}>
            <Input placeholder="N° carte nationale d'identité" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="dateDelivranceCNI" label={<span style={labelStyle}>Date délivrance CNI</span>}>
            <DatePicker style={{ width: '100%', borderRadius: 8 }} size="large" format="DD/MM/YYYY" placeholder="JJ/MM/AAAA" />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="numeroMinfi" label={<span style={labelStyle}>N° MINFI / solde</span>}>
            <Input placeholder="Matricule MINFI" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
      </Row>
    </Card>,

    /* ── Section 1 : Localisation ────────────────────────────────── */
    <Card key="local" {...sectionProps}>
      <Row gutter={[20, 4]}>
        <Col xs={24} md={12}>
          <Form.Item name="adresse_quartierDomicile" label={<span style={labelStyle}>Quartier / Village de domicile</span>}>
            <Input placeholder="Nom du quartier ou village" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            La région, le district et l'aire de santé seront déduits automatiquement depuis la hiérarchie géographique (fonctionnalité à venir).
          </Text>
        </Col>
      </Row>
    </Card>,

    /* ── Section 2 : Background professionnel ────────────────────── */
    <Card key="bg" {...sectionProps}>
      <Row gutter={[20, 4]}>
        <Col xs={24} md={12}>
          <Form.Item name="bg_niveauScolaire" label={<span style={labelStyle}>Niveau d'éducation</span>}>
            <Select placeholder="Niveau atteint" size="large">
              {NIVEAU_SCOLAIRE.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="bg_professionPrincipale" label={<span style={labelStyle}>Profession principale</span>}>
            <Input placeholder="Profession exercée" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="bg_lieuTravailPrincipal" label={<span style={labelStyle}>Lieu de travail principal</span>}>
            <Input placeholder="Structure / lieu de travail" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="bg_langueLocalePrincipale" label={<span style={labelStyle}>Langue locale principale</span>}>
            <Input placeholder="Ex: Bamiléké, Bassa, Haoussa…" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24}>
          <Form.Item name="bg_competencesInformatiques" label={<span style={labelStyle}>Compétences informatiques</span>}>
            <Checkbox.Group>
              <Row gutter={[8, 8]}>
                {COMPETENCES_INFORMATIQUES.map((c) => (
                  <Col key={c} xs={24} sm={12} md={8}>
                    <Checkbox value={c}>{c}</Checkbox>
                  </Col>
                ))}
              </Row>
            </Checkbox.Group>
          </Form.Item>
        </Col>
      </Row>
    </Card>,

    /* ── Section 3 : Statut fonctionnel ──────────────────────────── */
    <Card key="statut" {...sectionProps}>
      <Row gutter={[20, 4]}>
        <Col xs={24} md={8}>
          <Form.Item name="statutFonctionnel" label={<span style={labelStyle}>Statut fonctionnel</span>}>
            <Select placeholder="Statut" size="large" defaultValue="ACTIF">
              {STATUT_ASC.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item name="dateEffetStatut" label={<span style={labelStyle}>Date d'effet du statut</span>}>
            <DatePicker style={{ width: '100%', borderRadius: 8 }} size="large" format="DD/MM/YYYY" placeholder="JJ/MM/AAAA" />
          </Form.Item>
        </Col>
      </Row>
    </Card>,
  ];

  return (
    <div style={{ paddingBottom: 60, maxWidth: 900, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 28 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/agents')} />
        <div>
          <Title level={3} style={{ margin: 0 }}>Enregistrer un ASCp</Title>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Cahier des charges §9 — formulaire en 4 sections
          </Text>
        </div>
      </div>

      {/* Steps */}
      <Steps
        current={current}
        items={STEPS}
        style={{ marginBottom: 28 }}
        size="small"
      />

      {/* Form */}
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={{ statutFonctionnel: 'ACTIF' }}
      >
        {sections[current]}

        {/* Navigation */}
        <div style={{
          display: 'flex', justifyContent: 'space-between',
          marginTop: 24, paddingTop: 20,
          borderTop: '1px solid #f3f4f6',
        }}>
          <Button
            onClick={prevStep}
            disabled={current === 0}
            icon={<ArrowLeftOutlined />}
            size="large"
            style={{ borderRadius: 8 }}
          >
            Précédent
          </Button>

          <Space>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {current + 1} / {STEPS.length}
            </Text>
            {current < STEPS.length - 1 ? (
              <Button
                type="primary"
                onClick={nextStep}
                icon={<ArrowRightOutlined />}
                size="large"
                style={{ borderRadius: 8, background: '#0d4f3c', borderColor: '#0d4f3c' }}
              >
                Suivant
              </Button>
            ) : (
              <Button
                type="primary"
                onClick={onFinish}
                loading={isSubmitting}
                icon={<SaveOutlined />}
                size="large"
                style={{ borderRadius: 8, background: '#0d4f3c', borderColor: '#0d4f3c' }}
              >
                Enregistrer l'ASCp
              </Button>
            )}
          </Space>
        </div>
      </Form>
    </div>
  );
}

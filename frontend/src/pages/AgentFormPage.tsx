import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Form, Input, Button, Select, DatePicker, Steps, Card,
  Row, Col, Typography, Checkbox, InputNumber, message, Space, Skeleton, Grid,
} from 'antd';
import { ArrowLeftOutlined, ArrowRightOutlined, SaveOutlined } from '@ant-design/icons';

const { useBreakpoint } = Grid;
import { useAgentsStore } from '../store/agents.store';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;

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
  { title: 'Localisation', description: 'Région & adresse' },
  { title: 'Background', description: 'Formation & métier' },
  { title: 'Statut', description: 'Situation fonctionnelle' },
];

const lbl: React.CSSProperties = { fontWeight: 600, fontSize: 13 };

// Flatten Ascp API response into form fields (prefixed by section)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function flattenForForm(a: any): Record<string, unknown> {
  const v: Record<string, unknown> = {};
  // Section 1 — direct fields
  for (const k of ['nomComplet','prenom','petitNomLocal','sexe','villeNaissance',
    'regionNaissance','nomMere','regionOrigineDuPere','statutMatrimonial',
    'nombreEnfants','conditionPhysique','telephone','telephoneSecondaire',
    'email','numeroCNI','numeroMinfi']) {
    if (a[k] != null) v[k] = a[k];
  }
  if (a.dateNaissance)     v.dateNaissance = dayjs(a.dateNaissance);
  if (a.dateDelivranceCNI) v.dateDelivranceCNI = dayjs(a.dateDelivranceCNI);
  // Section 2 — adresse embedded
  const addr = a.adresse ?? {};
  if (addr.region)           v.adresse_region = addr.region;
  if (addr.quartierDomicile) v.adresse_quartierDomicile = addr.quartierDomicile;
  // Section 3 — backgroundProfessionnel embedded
  const bg = a.backgroundProfessionnel ?? {};
  if (bg.niveauScolaire)            v.bg_niveauScolaire = bg.niveauScolaire;
  if (bg.professionPrincipale)      v.bg_professionPrincipale = bg.professionPrincipale;
  if (bg.lieuTravailPrincipal)      v.bg_lieuTravailPrincipal = bg.lieuTravailPrincipal;
  if (bg.langueLocalePrincipale)    v.bg_langueLocalePrincipale = bg.langueLocalePrincipale;
  if (bg.competencesInformatiques?.length) v.bg_competencesInformatiques = bg.competencesInformatiques;
  // Section 4 — statut
  if (a.statutFonctionnel)  v.statutFonctionnel = a.statutFonctionnel;
  if (a.dateEffetStatut)    v.dateEffetStatut = dayjs(a.dateEffetStatut);
  return v;
}

export function AgentFormPage() {
  const navigate  = useNavigate();
  const { id }    = useParams<{ id?: string }>();
  const isEdit    = Boolean(id);
  const screens   = useBreakpoint();
  const isMobile  = !screens.md;

  const { selected, isLoading, fetchOne, createAgent, updateAgent } = useAgentsStore();
  const [form]         = Form.useForm();
  const [current, setCurrent]     = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [allValues, setAllValues] = useState<Record<string, unknown>>({});

  // In edit mode, load the existing record and pre-fill
  useEffect(() => {
    if (isEdit && id) {
      fetchOne(id).then(() => {/* selectedが更新される */});
    }
  }, [id]);

  useEffect(() => {
    if (isEdit && selected && (selected as any).id === id) {
      const flat = flattenForForm(selected);
      form.setFieldsValue(flat);
      setAllValues(flat);
    }
  }, [selected]);

  const save = (vals: Record<string, unknown>) =>
    setAllValues((prev) => ({ ...prev, ...vals }));

  const nextStep = async () => {
    try {
      const vals = await form.validateFields();
      save(vals);
      setCurrent((c) => c + 1);
    } catch { /* antd shows field errors */ }
  };

  const prevStep = () => {
    save(form.getFieldsValue());
    setCurrent((c) => c - 1);
  };

  const buildDto = async () => {
    const lastVals = await form.validateFields();
    const merged = { ...allValues, ...lastVals };

    const dateFields = ['dateNaissance', 'dateDelivranceCNI', 'dateEffetStatut'];
    for (const f of dateFields) {
      if (merged[f] && dayjs.isDayjs(merged[f])) {
        merged[f] = (merged[f] as ReturnType<typeof dayjs>).format('YYYY-MM-DD');
      }
    }

    const dto: Record<string, unknown> = {};
    const adresse: Record<string, unknown> = {};
    const bg: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(merged)) {
      if (k.startsWith('adresse_')) adresse[k.replace('adresse_', '')] = v;
      else if (k.startsWith('bg_'))  bg[k.replace('bg_', '')] = v;
      else dto[k] = v;
    }
    if (Object.keys(adresse).length) dto.adresse = adresse;
    if (Object.keys(bg).length) dto.backgroundProfessionnel = bg;
    return dto;
  };

  const onFinish = async () => {
    try {
      setIsSubmitting(true);
      const dto = await buildDto();
      if (isEdit && id) {
        await updateAgent(id, dto);
        message.success('Fiche ASCp mise à jour');
        navigate(`/agents/${id}`);
      } else {
        const created = await createAgent(dto);
        message.success('ASCp créé avec succès');
        navigate(`/agents/${created.id}`);
      }
    } catch (err: unknown) {
      const msg = (err as any)?.response?.data?.message;
      message.error(msg ?? (isEdit ? 'Erreur lors de la mise à jour' : 'Erreur lors de la création'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const sp = {
    style: { borderRadius: 12, border: '1px solid #f3f4f6' },
    styles: { body: { padding: isMobile ? '16px' : '28px 32px' } },
  };

  if (isEdit && (isLoading || !selected)) {
    return (
      <div style={{ paddingBottom: 40 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(`/agents`)} style={{ marginBottom: 20 }} />
        <Skeleton active paragraph={{ rows: 10 }} />
      </div>
    );
  }

  const sections = [
    /* ── Section 0 : Identification ──────────────────────────────── */
    <Card key="ident" {...sp}>
      <Row gutter={[20, 4]}>
        <Col xs={24} md={12}>
          <Form.Item name="nomComplet" label={<span style={lbl}>Nom complet <span style={{ color: '#e03131' }}>*</span></span>}
            rules={[{ required: true, message: 'Le nom complet est requis' }]}>
            <Input placeholder="NOM Prénom" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="prenom" label={<span style={lbl}>Prénom usuel</span>}>
            <Input placeholder="Prénom" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="petitNomLocal" label={<span style={lbl}>Petit nom local</span>}>
            <Input placeholder="Surnom ou nom local" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="sexe" label={<span style={lbl}>Sexe</span>}>
            <Select placeholder="Sexe" size="large">
              {SEXE.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="dateNaissance" label={<span style={lbl}>Date de naissance</span>}>
            <DatePicker style={{ width: '100%', borderRadius: 8 }} size="large" format="DD/MM/YYYY" placeholder="JJ/MM/AAAA" />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="villeNaissance" label={<span style={lbl}>Ville de naissance</span>}>
            <Input placeholder="Ville" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="regionNaissance" label={<span style={lbl}>Région de naissance</span>}>
            <Select placeholder="Région" size="large" allowClear>
              {REGIONS.map((r) => <Option key={r} value={r}>{r}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="nomMere" label={<span style={lbl}>Nom de la mère</span>}>
            <Input placeholder="Nom complet de la mère" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="regionOrigineDuPere" label={<span style={lbl}>Région d'origine du père</span>}>
            <Select placeholder="Région" size="large" allowClear>
              {REGIONS.map((r) => <Option key={r} value={r}>{r}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="statutMatrimonial" label={<span style={lbl}>Statut matrimonial</span>}>
            <Select placeholder="Situation" size="large">
              {STATUT_MATRIMONIAL.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="nombreEnfants" label={<span style={lbl}>Nombre d'enfants</span>}>
            <InputNumber min={0} style={{ width: '100%' }} size="large" />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="conditionPhysique" label={<span style={lbl}>Condition physique</span>}>
            <Select placeholder="Condition" size="large">
              {CONDITION_PHYSIQUE.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="telephone" label={<span style={lbl}>Téléphone principal</span>}
            rules={[{ pattern: /^[0-9+\s()-]{8,20}$/, message: 'Format invalide' }]}>
            <Input placeholder="+237 6XX XXX XXX" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="telephoneSecondaire" label={<span style={lbl}>Téléphone secondaire</span>}>
            <Input placeholder="+237 6XX XXX XXX" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="email" label={<span style={lbl}>Email</span>}
            rules={[{ type: 'email', message: 'Email invalide' }]}>
            <Input placeholder="exemple@email.com" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="numeroCNI" label={<span style={lbl}>Numéro CNI</span>}>
            <Input placeholder="N° carte nationale d'identité" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="dateDelivranceCNI" label={<span style={lbl}>Date délivrance CNI</span>}>
            <DatePicker style={{ width: '100%', borderRadius: 8 }} size="large" format="DD/MM/YYYY" placeholder="JJ/MM/AAAA" />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="numeroMinfi" label={<span style={lbl}>N° MINFI / solde</span>}>
            <Input placeholder="Matricule MINFI" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
      </Row>
    </Card>,

    /* ── Section 1 : Localisation ────────────────────────────────── */
    <Card key="local" {...sp}>
      <Row gutter={[20, 4]}>
        <Col xs={24} md={12}>
          <Form.Item name="adresse_region" label={<span style={lbl}>Région de résidence <span style={{ color: '#e03131' }}>*</span></span>}
            rules={[{ required: true, message: 'La région est requise pour les statistiques' }]}>
            <Select placeholder="Sélectionner la région" size="large">
              {REGIONS.map((r) => <Option key={r} value={r}>{r}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="adresse_quartierDomicile" label={<span style={lbl}>Quartier / Village de domicile</span>}>
            <Input placeholder="Nom du quartier ou village" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            Le district et l'aire de santé seront déduits automatiquement depuis la hiérarchie MFL (fonctionnalité à venir).
          </Text>
        </Col>
      </Row>
    </Card>,

    /* ── Section 2 : Background professionnel ────────────────────── */
    <Card key="bg" {...sp}>
      <Row gutter={[20, 4]}>
        <Col xs={24} md={12}>
          <Form.Item name="bg_niveauScolaire" label={<span style={lbl}>Niveau d'éducation</span>}>
            <Select placeholder="Niveau atteint" size="large">
              {NIVEAU_SCOLAIRE.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="bg_professionPrincipale" label={<span style={lbl}>Profession principale</span>}>
            <Input placeholder="Profession exercée" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="bg_lieuTravailPrincipal" label={<span style={lbl}>Lieu de travail principal</span>}>
            <Input placeholder="Structure / lieu de travail" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="bg_langueLocalePrincipale" label={<span style={lbl}>Langue locale principale</span>}>
            <Input placeholder="Ex: Bamiléké, Bassa, Haoussa…" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24}>
          <Form.Item name="bg_competencesInformatiques" label={<span style={lbl}>Compétences informatiques</span>}>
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
    <Card key="statut" {...sp}>
      <Row gutter={[20, 4]}>
        <Col xs={24} md={8}>
          <Form.Item name="statutFonctionnel" label={<span style={lbl}>Statut fonctionnel</span>}>
            <Select placeholder="Statut" size="large">
              {STATUT_ASC.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <Form.Item name="dateEffetStatut" label={<span style={lbl}>Date d'effet du statut</span>}>
            <DatePicker style={{ width: '100%', borderRadius: 8 }} size="large" format="DD/MM/YYYY" placeholder="JJ/MM/AAAA" />
          </Form.Item>
        </Col>
      </Row>
    </Card>,
  ];

  return (
    <div style={{ paddingBottom: 60, maxWidth: 900, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: isMobile ? 16 : 28 }}>
        <Button icon={<ArrowLeftOutlined />}
          onClick={() => navigate(isEdit && id ? `/agents/${id}` : '/agents')} />
        <div>
          <Title level={isMobile ? 4 : 3} style={{ margin: 0 }}>
            {isEdit ? 'Modifier la fiche ASCp' : 'Enregistrer un ASCp'}
          </Title>
          {!isMobile && (
            <Text type="secondary" style={{ fontSize: 13 }}>
              Cahier des charges §9 — formulaire en 4 sections
            </Text>
          )}
        </div>
      </div>

      {isMobile ? (
        /* Mobile: compact step indicator */
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          marginBottom: 16, padding: '10px 14px',
          background: '#fff', borderRadius: 10, border: '1px solid #f3f4f6',
        }}>
          <div style={{
            width: 28, height: 28, borderRadius: '50%',
            background: '#0d4f3c', color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 13, fontWeight: 700, flexShrink: 0,
          }}>
            {current + 1}
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 13 }}>{STEPS[current].title}</div>
            <div style={{ fontSize: 11, color: '#9ca3af' }}>
              Étape {current + 1} sur {STEPS.length}
            </div>
          </div>
          {/* Mini progress dots */}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
            {STEPS.map((_, i) => (
              <div key={i} style={{
                width: i === current ? 20 : 8, height: 8, borderRadius: 4,
                background: i <= current ? '#0d4f3c' : '#e5e7eb',
                transition: 'all 0.3s',
              }} />
            ))}
          </div>
        </div>
      ) : (
        <Steps current={current} items={STEPS} style={{ marginBottom: 28 }} size="small" />
      )}

      <Form form={form} layout="vertical" requiredMark={false}
        initialValues={{ statutFonctionnel: 'ACTIF' }}>
        {sections[current]}

        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginTop: 20, paddingTop: 16, borderTop: '1px solid #f3f4f6',
          gap: 8,
        }}>
          <Button onClick={prevStep} disabled={current === 0}
            icon={<ArrowLeftOutlined />} size={isMobile ? 'middle' : 'large'}
            style={{ borderRadius: 8 }}>
            {!isMobile && 'Précédent'}
          </Button>
          <Space size={8}>
            {!isMobile && (
              <Text type="secondary" style={{ fontSize: 12 }}>{current + 1} / {STEPS.length}</Text>
            )}
            {current < STEPS.length - 1 ? (
              <Button type="primary" onClick={nextStep}
                icon={<ArrowRightOutlined />}
                size={isMobile ? 'middle' : 'large'}
                style={{ borderRadius: 8, background: '#0d4f3c', borderColor: '#0d4f3c' }}>
                Suivant
              </Button>
            ) : (
              <Button type="primary" onClick={onFinish} loading={isSubmitting}
                icon={<SaveOutlined />} size={isMobile ? 'middle' : 'large'}
                style={{ borderRadius: 8, background: '#0d4f3c', borderColor: '#0d4f3c' }}>
                {isEdit ? 'Enregistrer' : 'Enregistrer'}
              </Button>
            )}
          </Space>
        </div>
      </Form>
    </div>
  );
}

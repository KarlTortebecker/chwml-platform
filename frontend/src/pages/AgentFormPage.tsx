import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Form, Input, Button, Select, DatePicker, Steps, Card,
  Row, Col, Typography, Checkbox, InputNumber, message, Space, Skeleton, Grid,
  Upload, Avatar, Divider,
} from 'antd';
import type { UploadProps } from 'antd';
import {
  ArrowLeftOutlined, ArrowRightOutlined, SaveOutlined, UserOutlined, LoadingOutlined,
} from '@ant-design/icons';

const { useBreakpoint } = Grid;
import { useAgentsStore } from '../store/agents.store';
import { api } from '../lib/api';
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
const COMPETENCES_LINGUISTIQUES = [
  'Lire le français', 'Écrire le français', "Lire l'anglais", "Écrire l'anglais", 'Parler la langue locale',
];
const REGIONS = [
  'Adamaoua', 'Centre', 'Est', 'Extrême-Nord', 'Littoral',
  'Nord', 'Nord-Ouest', 'Ouest', 'Sud', 'Sud-Ouest',
];

// §9 champ 19 — catégories d'ASC cumulables
const CATEGORIES_ASC: { value: string; label: string }[] = [
  { value: 'ASCP', label: 'ASCp' },
  { value: 'ACCRA', label: 'ACCRA' },
  { value: 'APS', label: 'APS' },
  { value: 'PERE_EDUCATEUR', label: 'Père éducateur' },
  { value: 'MERE_NAVIGATEUR', label: 'Mère navigateur' },
  { value: 'RELAIS_COMMUNAUTAIRE', label: 'Relais communautaire' },
  { value: 'AUTRE', label: 'Autre' },
];

// §9 champs 50-55 — listes d'activités fixées par le cahier des charges
const ACTIVITES_PAR_TYPE: { type: string; label: string; libelles: string[] }[] = [
  {
    type: 'CURATIVE', label: 'Activités curatives',
    libelles: ['Prise en charge communautaire du paludisme', 'Diarrhée', 'Prise en charge des maladies respiratoires', 'Autres (à préciser)'],
  },
  {
    type: 'PREVENTIVE', label: 'Activités préventives',
    libelles: [
      'Lutte contre la tuberculose en communauté', 'Lutte contre le VIH en communauté', 'Lutte contre les IST en communauté',
      'Santé du nouveau-né', 'Nutrition', "Santé de l'enfant et vaccination",
      'Violences basées sur le genre et violences sur les enfants, prévention du harcèlement, exploitation et abus sexuels',
      'Prévention de la Covid-19', 'Dépistage des maladies chroniques en communauté, hypertension et diabète', 'Autres (à préciser)',
    ],
  },
  {
    type: 'PROMOTIONNELLE', label: 'Activités promotionnelles',
    libelles: ['Communication pour le changement social et comportemental', 'Autres (à préciser)'],
  },
  {
    type: 'REHABILITATION', label: 'Activités de réhabilitation',
    libelles: ['WASH', 'Soins mère kangourou en communauté', 'Égalité de genre et droits humains', 'Réinsertion des anciens malades atteints de TB', 'Autres (à préciser)'],
  },
  {
    type: 'RAPPORTAGE', label: 'Activités de rapportage',
    libelles: [
      'Enregistrement des naissances', 'Surveillance des décès maternels, périnatals et ripostes en communauté',
      'Surveillance à base communautaire', 'Gestion des approvisionnements de stocks des médicaments et intrants', 'Autres (à préciser)',
    ],
  },
  {
    type: 'REFERENCE', label: 'Activités de référence',
    libelles: ['Référence des cas présentant des signes de gravité', 'Autres'],
  },
];

// §9 champ 69
const DIFFICULTES = [
  'Motivation insuffisante', 'Insuffisance de matériel', 'Rupture des stocks', 'Manque de moyen de locomotion',
  'Barrière linguistique', 'Rejet de la communauté', 'Faible taux de couverture par rapport aux objectifs', 'Autres (à préciser)',
];

const FREQUENCE_SUPERVISION = ['Trimestrielle', 'Semestrielle', 'Annuelle'];
const TYPE_CONTRAT = [{ value: 'PERMANENT', label: 'Permanent' }, { value: 'TEMPORAIRE', label: 'Temporaire' }];

const STEPS_CREATION = [
  { title: 'Identification', description: 'État civil, contact & catégories' },
  { title: 'Localisation', description: 'Région & adresse' },
  { title: 'Background', description: 'Formation & métier' },
  { title: 'Formation', description: "Parcours & modules" },
  { title: 'Suivi & financement', description: 'Statut, supervision, activités' },
];
const STEPS_EDITION = [
  { title: 'Identification', description: 'État civil & contact' },
  { title: 'Localisation', description: 'Région & adresse' },
  { title: 'Background', description: 'Formation & métier' },
  { title: 'Statut', description: 'Situation fonctionnelle' },
];

const lbl: React.CSSProperties = { fontWeight: 600, fontSize: 13 };
const sectionTitle: React.CSSProperties = { fontWeight: 700, fontSize: 14, marginBottom: 8, display: 'block' };

interface ModuleFormation { id: string; libelle: string; categorie: string | null; }

interface CategorieSelection { checked: boolean; anneeDebut?: ReturnType<typeof dayjs>; anneeFin?: ReturnType<typeof dayjs>; }
interface ModuleSelection { checked: boolean; anneeValidation?: number; }

// Flatten Ascp API response into form fields (prefixed by section)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function flattenForForm(a: any): Record<string, unknown> {
  const v: Record<string, unknown> = {};
  // Section 1 — direct fields
  for (const k of ['nomComplet','prenom','petitNomLocal','sexe','villeNaissance',
    'regionNaissance','nomMere','regionOrigineDuPere','statutMatrimonial',
    'nombreEnfants','conditionPhysique','telephone','telephoneSecondaire',
    'email','numeroCNI','numeroMinfi','photoUrl']) {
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
  if (bg.autresLanguesLocales)      v.bg_autresLanguesLocales = bg.autresLanguesLocales;
  if (bg.competencesInformatiques?.length) v.bg_competencesInformatiques = bg.competencesInformatiques;
  if (bg.competencesLinguistiques?.length) v.bg_competencesLinguistiques = bg.competencesLinguistiques;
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

  // ── Sections IV/V : hors du Form Ant Design (listes fixes CdC + référentiel modules) ──
  const [modules, setModules] = useState<ModuleFormation[]>([]);
  const [anneeEnrolement, setAnneeEnrolement] = useState<number | undefined>();
  const [moduleSelections, setModuleSelections] = useState<Record<string, ModuleSelection>>({});
  const [categorieSelections, setCategorieSelections] = useState<Record<string, CategorieSelection>>({});
  const [activiteSelections, setActiviteSelections] = useState<Record<string, string[]>>({});
  const [difficultesSelections, setDifficultesSelections] = useState<string[]>([]);
  const [photoUploading, setPhotoUploading] = useState(false);

  const STEPS = isEdit ? STEPS_EDITION : STEPS_CREATION;

  useEffect(() => {
    if (!isEdit) {
      api.get<ModuleFormation[]>('/referentiels/modules-formation')
        .then(({ data }) => setModules(data))
        .catch(() => setModules([]));
    }
  }, [isEdit]);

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

    const dateFields = [
      'dateNaissance', 'dateDelivranceCNI', 'dateEffetStatut',
      'sup_dateDerniereSupervision', 'contrat_debutPriseEnCharge', 'contrat_finContrat',
    ];
    for (const f of dateFields) {
      if (merged[f] && dayjs.isDayjs(merged[f])) {
        merged[f] = (merged[f] as ReturnType<typeof dayjs>).format('YYYY-MM-DD');
      }
    }

    const dto: Record<string, unknown> = {};
    const adresse: Record<string, unknown> = {};
    const bg: Record<string, unknown> = {};
    const sup: Record<string, unknown> = {};
    const contrat: Record<string, unknown> = {};
    // Champs lat/lng à plat dans le formulaire — recomposés en {lat,lng} pour le DTO backend
    let domicileLat: number | undefined, domicileLng: number | undefined;
    let travailLat: number | undefined, travailLng: number | undefined;
    for (const [k, v] of Object.entries(merged)) {
      if (v === undefined || v === null || v === '') continue;
      if (k === 'adresse_geolocalisationDomicile_lat') { domicileLat = v as number; continue; }
      if (k === 'adresse_geolocalisationDomicile_lng') { domicileLng = v as number; continue; }
      if (k === 'bg_geolocalisationTravail_lat') { travailLat = v as number; continue; }
      if (k === 'bg_geolocalisationTravail_lng') { travailLng = v as number; continue; }
      if (k.startsWith('adresse_')) adresse[k.replace('adresse_', '')] = v;
      else if (k.startsWith('bg_'))  bg[k.replace('bg_', '')] = v;
      else if (k.startsWith('sup_')) sup[k.replace('sup_', '')] = v;
      else if (k.startsWith('contrat_')) contrat[k.replace('contrat_', '')] = v;
      else dto[k] = v;
    }
    if (domicileLat != null && domicileLng != null) {
      adresse.geolocalisationDomicile = { lat: domicileLat, lng: domicileLng };
    }
    if (travailLat != null && travailLng != null) {
      bg.geolocalisationTravail = { lat: travailLat, lng: travailLng };
    }
    if (Object.keys(adresse).length) dto.adresse = adresse;
    if (Object.keys(bg).length) dto.backgroundProfessionnel = bg;

    if (!isEdit) {
      const categories = Object.entries(categorieSelections)
        .filter(([, v]) => v.checked)
        .map(([type, v]) => ({
          type,
          anneeDebut: v.anneeDebut ? v.anneeDebut.format('YYYY-MM-DD') : undefined,
          anneeFin: v.anneeFin ? v.anneeFin.format('YYYY-MM-DD') : undefined,
        }));
      if (categories.length) dto.categories = categories;

      const validations = Object.entries(moduleSelections)
        .filter(([, v]) => v.checked)
        .map(([moduleFormationId, v]) => ({ moduleFormationId, anneeValidation: v.anneeValidation }));
      if (anneeEnrolement || validations.length) {
        dto.parcoursFormation = { anneeEnrolement, validations: validations.length ? validations : undefined };
      }

      const activites = Object.entries(activiteSelections).flatMap(([type, libelles]) =>
        libelles.map((libelle) => ({ type, libelle })),
      );
      if (activites.length) dto.activites = activites;

      if (difficultesSelections.length) {
        dto.difficultes = difficultesSelections.map((type) => ({ type }));
      }

      if (Object.keys(sup).length) dto.supervision = sup;
      if (Object.keys(contrat).length) dto.contrat = contrat;
    }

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

  const uploadPhotoProps: UploadProps = {
    showUploadList: false,
    accept: '.jpg,.jpeg,.png,.webp',
    customRequest: async (options) => {
      const { file, onSuccess, onError } = options;
      const formData = new FormData();
      formData.append('photo', file as Blob);
      setPhotoUploading(true);
      try {
        const { data } = await api.post('/ascp/upload-photo', formData);
        form.setFieldValue('photoUrl', data.url);
        setAllValues((prev) => ({ ...prev, photoUrl: data.url }));
        onSuccess?.(data);
        message.success('Photo téléversée');
      } catch (err) {
        onError?.(err as Error);
        message.error("Échec de l'envoi de la photo");
      } finally {
        setPhotoUploading(false);
      }
    },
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

  const photoUrl = (allValues.photoUrl as string) || (form.getFieldValue('photoUrl') as string);

  const identificationSection = (
    <Card key="ident" {...sp}>
      <Row gutter={[20, 4]}>
        <Col xs={24}>
          <Space align="center" size={16} style={{ marginBottom: 12 }}>
            <Avatar
              size={72}
              src={photoUrl ? photoUrl : undefined}
              icon={!photoUrl ? <UserOutlined /> : undefined}
            />
            <Upload {...uploadPhotoProps}>
              <Button loading={photoUploading} icon={photoUploading ? <LoadingOutlined /> : undefined}>
                {photoUrl ? 'Changer la photo' : "Ajouter une photo (§9 champ 21)"}
              </Button>
            </Upload>
            <Form.Item name="photoUrl" noStyle><Input type="hidden" /></Form.Item>
          </Space>
        </Col>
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

      {!isEdit && (
        <>
          <Divider />
          <span style={sectionTitle}>Catégorie(s) d'ASC <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>(§9 champs 19-20 — cumulables)</Text></span>
          <Row gutter={[16, 12]}>
            {CATEGORIES_ASC.map((c) => {
              const sel = categorieSelections[c.value] ?? { checked: false };
              return (
                <Col xs={24} md={12} key={c.value}>
                  <Card size="small" style={{ borderRadius: 8 }}>
                    <Checkbox
                      checked={sel.checked}
                      onChange={(e) => setCategorieSelections((prev) => ({
                        ...prev, [c.value]: { ...sel, checked: e.target.checked },
                      }))}
                    >
                      {c.label}
                    </Checkbox>
                    {sel.checked && (
                      <Row gutter={8} style={{ marginTop: 8 }}>
                        <Col span={12}>
                          <DatePicker picker="year" placeholder="Année début" style={{ width: '100%' }}
                            value={sel.anneeDebut}
                            onChange={(d) => setCategorieSelections((prev) => ({
                              ...prev, [c.value]: { ...sel, anneeDebut: d ?? undefined },
                            }))}
                          />
                        </Col>
                        <Col span={12}>
                          <DatePicker picker="year" placeholder="Année fin (si terminé)" style={{ width: '100%' }}
                            value={sel.anneeFin}
                            onChange={(d) => setCategorieSelections((prev) => ({
                              ...prev, [c.value]: { ...sel, anneeFin: d ?? undefined },
                            }))}
                          />
                        </Col>
                      </Row>
                    )}
                  </Card>
                </Col>
              );
            })}
          </Row>
        </>
      )}
    </Card>
  );

  const localisationSection = (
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
        <Col xs={24} md={12}>
          <Form.Item name="adresse_geolocalisationDomicile_lat" label={<span style={lbl}>Latitude domicile</span>}>
            <InputNumber style={{ width: '100%' }} size="large" step={0.000001} placeholder="Ex: 3.848" />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="adresse_geolocalisationDomicile_lng" label={<span style={lbl}>Longitude domicile</span>}>
            <InputNumber style={{ width: '100%' }} size="large" step={0.000001} placeholder="Ex: 11.502" />
          </Form.Item>
        </Col>
        <Col xs={24}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            Département, district, aire de santé, FOSA de rattachement et zone d'intervention seront disponibles
            une fois le référentiel géographique (S11) et la synchronisation MFL (S16) en place.
          </Text>
        </Col>
      </Row>
    </Card>
  );

  const backgroundSection = (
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
        <Col xs={24} md={6}>
          <Form.Item name="bg_geolocalisationTravail_lat" label={<span style={lbl}>Latitude travail</span>}>
            <InputNumber style={{ width: '100%' }} size="large" step={0.000001} />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="bg_geolocalisationTravail_lng" label={<span style={lbl}>Longitude travail</span>}>
            <InputNumber style={{ width: '100%' }} size="large" step={0.000001} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="bg_langueLocalePrincipale" label={<span style={lbl}>Langue locale principale</span>}>
            <Input placeholder="Ex: Bamiléké, Bassa, Haoussa…" size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="bg_autresLanguesLocales" label={<span style={lbl}>Autres langues locales parlées</span>}>
            <Input placeholder="Ex: Ewondo, Douala…" size="large" style={{ borderRadius: 8 }} />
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
        <Col xs={24}>
          <Form.Item name="bg_competencesLinguistiques" label={<span style={lbl}>Compétences linguistiques</span>}>
            <Checkbox.Group>
              <Row gutter={[8, 8]}>
                {COMPETENCES_LINGUISTIQUES.map((c) => (
                  <Col key={c} xs={24} sm={12} md={8}>
                    <Checkbox value={c}>{c}</Checkbox>
                  </Col>
                ))}
              </Row>
            </Checkbox.Group>
          </Form.Item>
        </Col>
      </Row>
    </Card>
  );

  const formationSection = (
    <Card key="formation" {...sp}>
      <Row gutter={[20, 12]}>
        <Col xs={24} md={8}>
          <div style={sectionTitle}>Année d'enrôlement</div>
          <InputNumber
            style={{ width: '100%' }} size="large" min={1990} max={2100}
            placeholder="Ex: 2022" value={anneeEnrolement}
            onChange={(v) => setAnneeEnrolement(v ?? undefined)}
          />
        </Col>
        <Col xs={24}>
          <Divider />
          <span style={sectionTitle}>Modules de formation reçus <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>(cocher chaque module validé, préciser l'année)</Text></span>
          <Row gutter={[12, 12]}>
            {modules.map((m) => {
              const sel = moduleSelections[m.id] ?? { checked: false };
              return (
                <Col xs={24} md={12} key={m.id}>
                  <Card size="small" style={{ borderRadius: 8 }}>
                    <Checkbox
                      checked={sel.checked}
                      onChange={(e) => setModuleSelections((prev) => ({
                        ...prev, [m.id]: { ...sel, checked: e.target.checked },
                      }))}
                    >
                      {m.libelle}
                    </Checkbox>
                    {sel.checked && (
                      <DatePicker picker="year" placeholder="Année de validation" style={{ width: '100%', marginTop: 8 }}
                        value={sel.anneeValidation ? dayjs().year(sel.anneeValidation) : undefined}
                        onChange={(d) => setModuleSelections((prev) => ({
                          ...prev, [m.id]: { ...sel, anneeValidation: d?.year() },
                        }))}
                      />
                    )}
                  </Card>
                </Col>
              );
            })}
            {modules.length === 0 && (
              <Col xs={24}><Text type="secondary">Chargement du catalogue de modules…</Text></Col>
            )}
          </Row>
        </Col>
      </Row>
    </Card>
  );

  const suiviSection = (
    <Card key="suivi" {...sp}>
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

        {!isEdit && (
          <>
            <Col xs={24}><Divider style={{ margin: '4px 0 12px' }} /></Col>
            <Col xs={24}><span style={sectionTitle}>Supervision</span></Col>
            <Col xs={24} md={8}>
              <Form.Item name="sup_frequence" label={<span style={lbl}>Fréquence de supervision</span>}>
                <Select placeholder="Fréquence" size="large" allowClear>
                  {FREQUENCE_SUPERVISION.map((f) => <Option key={f} value={f}>{f}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="sup_dateDerniereSupervision" label={<span style={lbl}>Date dernière supervision</span>}>
                <DatePicker style={{ width: '100%' }} size="large" format="DD/MM/YYYY" placeholder="JJ/MM/AAAA" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="sup_entiteSuperviseuse" label={<span style={lbl}>Entité superviseuse</span>}>
                <Input placeholder="Commune, District, OSCD, Aire de santé…" size="large" style={{ borderRadius: 8 }} />
              </Form.Item>
            </Col>

            <Col xs={24}><Divider style={{ margin: '4px 0 12px' }} /></Col>
            <Col xs={24}><span style={sectionTitle}>Motivation financière & contractualisation</span></Col>
            <Col xs={24} md={8}>
              <Form.Item name="contrat_motivationFinanciere" label={<span style={lbl}>Motivation financière</span>} valuePropName="checked">
                <Checkbox>L'agent perçoit une rémunération</Checkbox>
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="contrat_montantMensuel" label={<span style={lbl}>Montant mensuel (XAF)</span>}>
                <InputNumber style={{ width: '100%' }} size="large" min={0} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="contrat_contractualise" label={<span style={lbl}>Contractualisé</span>} valuePropName="checked">
                <Checkbox>Un contrat existe</Checkbox>
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="contrat_organisationContractuelle" label={<span style={lbl}>Organisation signataire</span>}>
                <Input size="large" style={{ borderRadius: 8 }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="contrat_typeContrat" label={<span style={lbl}>Type de contrat</span>}>
                <Select placeholder="Type" size="large" allowClear>
                  {TYPE_CONTRAT.map((t) => <Option key={t.value} value={t.value}>{t.label}</Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="contrat_debutPriseEnCharge" label={<span style={lbl}>Début prise en charge</span>}>
                <DatePicker style={{ width: '100%' }} size="large" format="DD/MM/YYYY" placeholder="JJ/MM/AAAA" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="contrat_finContrat" label={<span style={lbl}>Fin du contrat</span>}>
                <DatePicker style={{ width: '100%' }} size="large" format="DD/MM/YYYY" placeholder="JJ/MM/AAAA" />
              </Form.Item>
            </Col>

            <Col xs={24}><Divider style={{ margin: '4px 0 12px' }} /></Col>
            <Col xs={24}><span style={sectionTitle}>Activités menées</span></Col>
            {ACTIVITES_PAR_TYPE.map(({ type, label, libelles }) => (
              <Col xs={24} md={12} key={type}>
                <Card size="small" title={label} style={{ borderRadius: 8 }}>
                  <Checkbox.Group
                    value={activiteSelections[type] ?? []}
                    onChange={(vals) => setActiviteSelections((prev) => ({ ...prev, [type]: vals as string[] }))}
                  >
                    <Row gutter={[8, 8]}>
                      {libelles.map((l) => (
                        <Col xs={24} key={l}><Checkbox value={l}>{l}</Checkbox></Col>
                      ))}
                    </Row>
                  </Checkbox.Group>
                </Card>
              </Col>
            ))}

            <Col xs={24}><Divider style={{ margin: '4px 0 12px' }} /></Col>
            <Col xs={24}>
              <span style={sectionTitle}>Difficultés particulières rencontrées</span>
              <Checkbox.Group value={difficultesSelections} onChange={(vals) => setDifficultesSelections(vals as string[])}>
                <Row gutter={[8, 8]}>
                  {DIFFICULTES.map((d) => (
                    <Col xs={24} sm={12} md={8} key={d}><Checkbox value={d}>{d}</Checkbox></Col>
                  ))}
                </Row>
              </Checkbox.Group>
            </Col>
          </>
        )}
      </Row>
    </Card>
  );

  const sections = isEdit
    ? [identificationSection, localisationSection, backgroundSection, suiviSection]
    : [identificationSection, localisationSection, backgroundSection, formationSection, suiviSection];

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
              Cahier des charges §9 — formulaire en {STEPS.length} sections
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

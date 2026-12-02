import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Form, Input, Button, Select, AutoComplete, DatePicker, Steps, Card, Alert,
  Row, Col, Typography, Checkbox, InputNumber, message, Space, Skeleton, Grid,
  Upload, Avatar, Divider, Result,
} from 'antd';
import type { UploadProps } from 'antd';
import {
  ArrowLeftOutlined, ArrowRightOutlined, SaveOutlined, UserOutlined, LoadingOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';

const { useBreakpoint } = Grid;
import { useAgentsStore, estEnFile } from '../store/agents.store';
import { ChampsPersonnalises } from '../components/ChampsPersonnalises';
import { FormItemBase } from '../components/FormItemBase';
import { useFormulaire } from '../store/formulaire.store';
import { SECTIONS_FORMULAIRE, conditionRemplie, estVide, nomChamp } from '../utils/champsPersonnalises';
import { usePhoto } from '../lib/photo';
import { api } from '../lib/api';
import { ecrirePhoto, db } from '../offline/db';
import { estErreurReseau } from '../offline/connectivity';
import { nouvelUuid } from '../offline/outbox';
import { avecRepliLocal, CLE_MODULES, CLE_RESSOURCES, CLE_STRUCTURES } from '../offline/referentiels';
import dayjs from 'dayjs';
import { BRAND } from '../theme/brand';
import {
  LocalisationCascade, SELECTION_VIDE, feuilleDe,
  type SelectionLocalisation,
} from '../components/LocalisationCascade';
import {
  useGeoStore, NIVEAUX_LOCALITE,
  type Localite, type StructureSanitaire,
} from '../store/geo.store';

const { Title, Text } = Typography;
const { Option } = Select;

/**
 * Régions du Cameroun — conservées pour les seuls champs 13 et 15 (région de
 * naissance, région d'origine du père), qui sont des informations d'état civil
 * sans rattachement au référentiel géographique. La région de résidence
 * (§9 champ 22) vient désormais de `GET /geographie/localites` via
 * `LocalisationCascade`.
 */

/** Index de l'étape Localisation, pour la validation de la région (§9 champ 22). */
const ETAPE_LOCALISATION = 1;

const lbl: React.CSSProperties = { fontWeight: 600, fontSize: 13 };
const sectionTitle: React.CSSProperties = { fontWeight: 700, fontSize: 14, marginBottom: 8, display: 'block' };

interface ModuleFormation { id: string; libelle: string; categorie: string | null; }
interface Ressource { id: string; nom: string; categorie: 'EQUIPEMENT' | 'INTRANT'; }

/** Catalogues §9 champs 48-49, chargés depuis GET /referentiels/ressources. */
const CATEGORIES_RESSOURCE: { cle: 'EQUIPEMENT' | 'INTRANT'; titreKey: string }[] = [
  { cle: 'EQUIPEMENT', titreKey: 'form.formation.ressources.equipement' },
  { cle: 'INTRANT', titreKey: 'form.formation.ressources.intrant' },
];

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

  // Section V — supervision et contrat (findOneDetail les renvoie en listes
  // triées par date décroissante : le plus récent fait foi dans le formulaire).
  const sup = a.supervisions?.[0];
  if (sup) {
    if (sup.frequence)          v.sup_frequence = sup.frequence;
    if (sup.entiteSuperviseuse) v.sup_entiteSuperviseuse = sup.entiteSuperviseuse;
    if (sup.profilSuperviseur)  v.sup_profilSuperviseur = sup.profilSuperviseur;
    if (sup.dateDerniereSupervision) {
      v.sup_dateDerniereSupervision = dayjs(sup.dateDerniereSupervision);
    }
  }
  const contrat = a.contrats?.[0];
  if (contrat) {
    if (contrat.motivationFinanciere != null) v.contrat_motivationFinanciere = contrat.motivationFinanciere;
    if (contrat.contractualise != null)       v.contrat_contractualise = contrat.contractualise;
    if (contrat.montantMensuel != null)       v.contrat_montantMensuel = Number(contrat.montantMensuel);
    if (contrat.organisationContractuelle)    v.contrat_organisationContractuelle = contrat.organisationContractuelle;
    if (contrat.organisationAutrePrecision)   v.contrat_organisationAutrePrecision = contrat.organisationAutrePrecision;
    if (contrat.typeContrat)                  v.contrat_typeContrat = contrat.typeContrat;
    if (contrat.debutPriseEnCharge) v.contrat_debutPriseEnCharge = dayjs(contrat.debutPriseEnCharge);
    if (contrat.finContrat)         v.contrat_finContrat = dayjs(contrat.finContrat);
  }
  return v;
}

export function AgentFormPage() {
  const navigate  = useNavigate();
  const { id }    = useParams<{ id?: string }>();
  const isEdit    = Boolean(id);
  const screens   = useBreakpoint();
  const isMobile  = !screens.md;
  const { t }     = useTranslation('ascp');

  const { selected, isLoading, fetchOne, createAgent, updateAgent, ficheIndisponible } = useAgentsStore();
  const [form]         = Form.useForm();
  const champsPerso    = useFormulaire((e) => e.champs);
  const chargerFormulaire = useFormulaire((e) => e.charger);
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
  const [photoLocale, setPhotoLocale] = useState<{ id: string; apercu: string } | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);

  // ── Section II : référentiel géographique (S11) ──
  const [localisation, setLocalisation] = useState<SelectionLocalisation>(SELECTION_VIDE);
  const [structures, setStructures] = useState<StructureSanitaire[]>([]);
  const [fosaId, setFosaId] = useState<string | undefined>();
  const [zoneOptions, setZoneOptions] = useState<Localite[]>([]);
  const [zoneIds, setZoneIds] = useState<string[]>([]);

  // ── §9 champs 48-49 (dotations) et 56-57 (renforcement de capacités) ──
  const [ressources, setRessources] = useState<Ressource[]>([]);
  const [dotationIds, setDotationIds] = useState<string[]>([]);
  const [besoinRenforcement, setBesoinRenforcement] = useState<boolean | undefined>();
  const [modulesSouhaites, setModulesSouhaites] = useState<string[]>([]);

  const { chargerChaine, chargerChaineParNoms } = useGeoStore();

  // ── Listes traduites (recalculées à chaque rendu pour suivre la langue active) ──
  const SEXE = [
    { value: 'MASCULIN', label: t('options.sexe.MASCULIN') },
    { value: 'FEMININ', label: t('options.sexe.FEMININ') },
  ];
  const STATUT_MATRIMONIAL = [
    { value: 'CELIBATAIRE', label: t('options.statutMatrimonial.CELIBATAIRE') },
    { value: 'MARIE', label: t('options.statutMatrimonial.MARIE') },
    { value: 'MARIAGE_COUTUMIER', label: t('options.statutMatrimonial.MARIAGE_COUTUMIER') },
    { value: 'UNION_LIBRE', label: t('options.statutMatrimonial.UNION_LIBRE') },
    { value: 'DIVORCE', label: t('options.statutMatrimonial.DIVORCE') },
    { value: 'SEPARE', label: t('options.statutMatrimonial.SEPARE') },
    { value: 'VEUF', label: t('options.statutMatrimonial.VEUF') },
  ];
  const CONDITION_PHYSIQUE = [
    { value: 'NORMAL', label: t('options.conditionPhysique.NORMAL') },
    { value: 'HANDICAPE', label: t('options.conditionPhysique.HANDICAPE') },
  ];
  const STATUT_ASC = [
    { value: 'ACTIF', label: t('options.statutAsc.ACTIF') },
    { value: 'INACTIF', label: t('options.statutAsc.INACTIF') },
    { value: 'DECEDE', label: t('options.statutAsc.DECEDE') },
  ];
  const NIVEAU_SCOLAIRE = [
    { value: 'NON_SCOLARISE', label: t('options.niveauScolaire.NON_SCOLARISE') },
    { value: 'CEPE', label: t('options.niveauScolaire.CEPE') },
    { value: 'BEPC', label: t('options.niveauScolaire.BEPC') },
    { value: 'PROBATOIRE', label: t('options.niveauScolaire.PROBATOIRE') },
    { value: 'BACCALAUREAT', label: t('options.niveauScolaire.BACCALAUREAT') },
    { value: 'BTS', label: t('options.niveauScolaire.BTS') },
    { value: 'LICENCE', label: t('options.niveauScolaire.LICENCE') },
    { value: 'MAITRISE', label: t('options.niveauScolaire.MAITRISE') },
    { value: 'DOCTORAT', label: t('options.niveauScolaire.DOCTORAT') },
  ];
  const COMPETENCES_INFORMATIQUES = t('form.background.competencesInformatiques', { returnObjects: true }) as string[];
  const COMPETENCES_LINGUISTIQUES = t('form.background.competencesLinguistiques', { returnObjects: true }) as string[];
  /**
   * §9 champ 36 — PROFESSION PRINCIPALE : le cahier des charges impose un
   * "menu déroulant des métiers" en suivant la "nomenclature INS", mais cette
   * nomenclature n'est PAS annexée au cahier des charges et n'existe nulle
   * part dans ce dépôt. La liste ci-dessous est une liste de départ de
   * professions courantes plausibles pour le contexte camerounais, fournie
   * uniquement pour ne pas bloquer la saisie — ce n'est PAS la nomenclature
   * officielle de l'INS (Institut National de la Statistique). Le champ reste
   * en saisie libre (AutoComplete) pour ne jamais empêcher un agent de terrain
   * de saisir une profession absente de la liste. À REMPLACER par la vraie
   * nomenclature INS dès que la CHAI/DOSTS la fournira.
   */
  const PROFESSIONS_COURANTES = (
    t('form.background.professionsCourantes', { returnObjects: true }) as string[]
  ).map((p) => ({ value: p }));
  const REGIONS = t('regions', { returnObjects: true }) as string[];

  // §9 champ 19 — catégories d'ASC cumulables
  const CATEGORIES_ASC: { value: string; label: string }[] = [
    { value: 'ASCP', label: t('options.categoriesAsc.ASCP') },
    { value: 'ACCRA', label: t('options.categoriesAsc.ACCRA') },
    { value: 'APS', label: t('options.categoriesAsc.APS') },
    { value: 'PERE_EDUCATEUR', label: t('options.categoriesAsc.PERE_EDUCATEUR') },
    { value: 'MERE_NAVIGATEUR', label: t('options.categoriesAsc.MERE_NAVIGATEUR') },
    { value: 'RELAIS_COMMUNAUTAIRE', label: t('options.categoriesAsc.RELAIS_COMMUNAUTAIRE') },
    // Catégories de l'outil de collecte de la DOSTS (base nettoyée, octobre 2026).
    { value: 'DISTRIBUTEUR_COMMUNAUTAIRE', label: t('options.categoriesAsc.DISTRIBUTEUR_COMMUNAUTAIRE') },
    { value: 'MENTOR_COMMUNAUTAIRE_TB', label: t('options.categoriesAsc.MENTOR_COMMUNAUTAIRE_TB') },
    { value: 'PAPA_CHAMPION', label: t('options.categoriesAsc.PAPA_CHAMPION') },
    { value: 'AUTRE', label: t('options.categoriesAsc.AUTRE') },
  ];

  // §9 champs 50-55 — listes d'activités fixées par le cahier des charges
  const ACTIVITES_PAR_TYPE: { type: string; label: string; libelles: string[] }[] = [
    {
      type: 'CURATIVE', label: t('form.suivi.activites.curative.label'),
      libelles: t('form.suivi.activites.curative.items', { returnObjects: true }) as string[],
    },
    {
      type: 'PREVENTIVE', label: t('form.suivi.activites.preventive.label'),
      libelles: t('form.suivi.activites.preventive.items', { returnObjects: true }) as string[],
    },
    {
      type: 'PROMOTIONNELLE', label: t('form.suivi.activites.promotionnelle.label'),
      libelles: t('form.suivi.activites.promotionnelle.items', { returnObjects: true }) as string[],
    },
    {
      type: 'REHABILITATION', label: t('form.suivi.activites.rehabilitation.label'),
      libelles: t('form.suivi.activites.rehabilitation.items', { returnObjects: true }) as string[],
    },
    {
      type: 'RAPPORTAGE', label: t('form.suivi.activites.rapportage.label'),
      libelles: t('form.suivi.activites.rapportage.items', { returnObjects: true }) as string[],
    },
    {
      type: 'REFERENCE', label: t('form.suivi.activites.reference.label'),
      libelles: t('form.suivi.activites.reference.items', { returnObjects: true }) as string[],
    },
  ];

  // §9 champ 69
  const DIFFICULTES = t('form.suivi.difficultes.items', { returnObjects: true }) as string[];

  const FREQUENCE_SUPERVISION = t('form.frequenceSupervision', { returnObjects: true }) as string[];
  const TYPE_CONTRAT = [
    { value: 'PERMANENT', label: t('options.typeContrat.PERMANENT') },
    { value: 'TEMPORAIRE', label: t('options.typeContrat.TEMPORAIRE') },
  ];

  /**
   * Les cinq sections du §9. La création et l'édition partagent désormais le
   * même parcours : une fiche dont les sections IV et V ne seraient saisissables
   * qu'à la création laisserait une erreur de module, de contrat ou d'activité
   * définitivement figée, alors que le §10 classe « modifier un profil ASC »
   * parmi les exigences obligatoires.
   */
  // La description de chaque étape ne tient qu'à partir de lg (992px) : entre
  // md et lg, 5 colonnes horizontales n'ont pas la place pour un sous-titre
  // et le texte se brise mot par mot (Steps AntD ne gère pas ce palier seul).
  const STEPS = [
    { title: t('form.steps.identification.title'), description: screens.lg ? t('form.steps.identification.description') : undefined },
    { title: t('form.steps.localisation.title'), description: screens.lg ? t('form.steps.localisation.description') : undefined },
    { title: t('form.steps.background.title'), description: screens.lg ? t('form.steps.background.description') : undefined },
    { title: t('form.steps.formation.title'), description: screens.lg ? t('form.steps.formation.description') : undefined },
    { title: t('form.steps.suivi.title'), description: screens.lg ? t('form.steps.suivi.description') : undefined },
  ];

  /**
   * Une fiche déjà validée ne se modifie plus directement : le PATCH crée des
   * demandes de modification examinées au niveau attribut (§10 — Workflow).
   */
  const ficheValidee = Boolean(isEdit && (selected as { valide?: boolean } | null)?.valide);

  // Catalogues nécessaires aux deux modes (la création comme l'édition
  // désormais, l'étape Formation étant accessible dans les deux cas).
  useEffect(() => {
    // Réseau d'abord, copie locale en repli : la saisie doit fonctionner sans connexion.
    avecRepliLocal(CLE_MODULES, () =>
      api.get<ModuleFormation[]>('/referentiels/modules-formation').then((r) => r.data))
      .then(setModules)
      .catch(() => setModules([]));
    avecRepliLocal(CLE_RESSOURCES, () =>
      api.get<Ressource[]>('/referentiels/ressources').then((r) => r.data))
      .then(setRessources)
      .catch(() => setRessources([]));
    avecRepliLocal(CLE_STRUCTURES, () =>
      api.get<{ data: StructureSanitaire[] }>('/geographie/structures', { params: { limit: 500 } })
        .then((r) => r.data))
      .then((data) => setStructures(data.data ?? []))
      .catch(() => setStructures([]));
  }, []);

  // Champs ajoutés par l'administrateur : définition en vigueur (copie locale hors ligne).
  useEffect(() => { void chargerFormulaire(); }, [chargerFormulaire]);

  // In edit mode, load the existing record and pre-fill
  useEffect(() => {
    if (isEdit && id) {
      fetchOne(id).then(() => {/* selectedが更新される */});
    }
  }, [id]);

  // Valeurs des champs personnalisés d'une fiche en édition (les dates redeviennent des dayjs).
  useEffect(() => {
    const a = selected as { id?: string; champsPersonnalises?: Record<string, unknown> } | null;
    if (!isEdit || !a || a.id !== id) return;
    const valeurs: Record<string, unknown> = {};
    for (const c of champsPerso) {
      const v = a.champsPersonnalises?.[c.cle];
      if (v === undefined || v === null) continue;
      valeurs[nomChamp(c.cle)] = c.type === 'DATE' && typeof v === 'string' ? dayjs(v) : v;
    }
    form.setFieldsValue(valeurs);
    setAllValues((prev) => ({ ...prev, ...valeurs }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, champsPerso, id, isEdit]);

  // Pré-remplissage complet en édition : les sections I à V sont toutes
  // modifiables, il faut donc restituer aussi les collections liées renvoyées
  // par findOneDetail, et pas seulement les colonnes à plat de l'agrégat.
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const a = selected as any;
    if (!isEdit || !a || a.id !== id) return;

    const flat = flattenForForm(a);
    form.setFieldsValue(flat);
    setAllValues(flat);

    // §9 champs 19-20 — catégories cumulables
    setCategorieSelections(
      Object.fromEntries(
        (a.categories ?? []).map((c: any) => [
          c.type,
          {
            checked: true,
            anneeDebut: c.anneeDebut ? dayjs(c.anneeDebut) : undefined,
            anneeFin: c.anneeFin ? dayjs(c.anneeFin) : undefined,
          },
        ]),
      ),
    );

    // §9 champs 43-44 — parcours de formation
    setAnneeEnrolement(a.parcoursFormation?.anneeEnrolement ?? undefined);
    setModuleSelections(
      Object.fromEntries(
        (a.parcoursFormation?.validations ?? []).map((v: any) => [
          v.moduleFormationId,
          { checked: true, anneeValidation: v.anneeValidation ?? undefined },
        ]),
      ),
    );

    // §9 champs 50-55 et 69 — activités et difficultés
    const parType: Record<string, string[]> = {};
    for (const act of a.activites ?? []) {
      parType[act.type] = [...(parType[act.type] ?? []), act.libelle];
    }
    setActiviteSelections(parType);
    setDifficultesSelections((a.difficultes ?? []).map((d: any) => d.type));

    // §9 champs 48-49 et 56-57
    setDotationIds((a.dotations ?? []).map((d: any) => d.ressourceId));
    setBesoinRenforcement(a.besoinRenforcement ?? undefined);
    setModulesSouhaites((a.besoinsRenforcement ?? []).map((b: any) => b.moduleFormationId));

    // §9 champs 28-32 et 34 — FOSA de rattachement et zone d'intervention
    setFosaId(a.structureRattachementActuelleId ?? undefined);
    const zones = (a.zonesIntervention ?? []).filter((z: any) => z.localite);
    setZoneIds(zones.map((z: any) => z.localiteId));
    setZoneOptions(zones.map((z: any) => z.localite));

    // §9 champs 22-27 — reconstitue la cascade depuis le quartier enregistré.
    const appliquerChaine = (chaine: Localite[]) => {
      if (!chaine.length) return;
      const ids = [...SELECTION_VIDE.ids];
      const noms = [...SELECTION_VIDE.noms];
      // Indexé par type et non par position : une hiérarchie incomplète
      // (quartier rattaché directement à une aire de santé) décalerait sinon
      // tous les niveaux.
      for (const loc of chaine) {
        const niveau = NIVEAUX_LOCALITE.indexOf(loc.type);
        if (niveau >= 0) { ids[niveau] = loc.id; noms[niveau] = loc.nom; }
      }
      setLocalisation({ ids, noms });
    };
    // Sans identifiant de localité (fiche importée, ou dont la localité n'est
    // plus dans le référentiel), on retrouve la cascade par les libellés.
    const parLibelles = () => {
      if (a.adresse?.region) chargerChaineParNoms(a.adresse).then(appliquerChaine);
    };
    if (a.adresse?.quartierId) {
      chargerChaine(a.adresse.quartierId).then((chaine) => (chaine.length ? appliquerChaine(chaine) : parLibelles()));
    } else {
      parLibelles();
    }
  }, [selected, isEdit, id, form, chargerChaine, chargerChaineParNoms]);

  const save = (vals: Record<string, unknown>) =>
    setAllValues((prev) => ({ ...prev, ...vals }));

  /**
   * Recherche libre dans le référentiel pour la zone d'intervention (§9
   * champ 34) : contrairement aux six niveaux de la cascade, une localité
   * couverte n'est pas contrainte à un parent, la recherche porte donc sur
   * l'ensemble du référentiel. Les options déjà sélectionnées sont conservées
   * pour que leur libellé ne disparaisse pas d'une recherche à l'autre.
   */
  const rechercherLocalites = async (recherche: string) => {
    if (recherche.trim().length < 2) return;
    try {
      const { data } = await api.get<{ data: Localite[] }>('/geographie/localites', {
        params: { search: recherche, limit: 50 },
      });
      setZoneOptions((prev) => {
        const parId = new Map(prev.filter((l) => zoneIds.includes(l.id)).map((l) => [l.id, l]));
        for (const l of data.data ?? []) parId.set(l.id, l);
        return [...parId.values()];
      });
    } catch (err) {
      // Hors ligne : recherche dans les localités téléchargées.
      if (!estErreurReseau(err)) return;
      const terme = recherche.trim().toLowerCase();
      const trouvees = (await db.localites.filter((l) => l.nom.toLowerCase().includes(terme)).limit(50).toArray()) as unknown as Localite[];
      setZoneOptions((prev) => {
        const parId = new Map(prev.filter((l) => zoneIds.includes(l.id)).map((l) => [l.id, l]));
        for (const l of trouvees) parId.set(l.id, l);
        return [...parId.values()];
      });
    }
  };

  const nextStep = async () => {
    // La région de résidence (§9 champ 22, obligatoire) est portée par la
    // cascade géographique, hors du Form Ant Design : contrôle explicite.
    // En édition, une fiche antérieure au référentiel géographique n'a qu'un
    // libellé de région en base : l'exiger dans la cascade rendrait toutes ces
    // fiches immodifiables tant que la MFL n'est pas importée.
    const regionHeritee = Boolean(
      isEdit && (selected as { adresse?: { region?: string } } | null)?.adresse?.region,
    );
    if (current === ETAPE_LOCALISATION && !localisation.ids[0] && !regionHeritee) {
      message.error(t('form.messages.regionRequired'));
      return;
    }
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
    for (const [k, valeurBrute] of Object.entries(merged)) {
      if (k.startsWith('cp_')) continue; // champs personnalisés : traités plus bas
      if (valeurBrute === undefined || valeurBrute === null) continue;
      // En édition, un champ vidé doit réellement effacer la valeur : sans
      // cela l'utilisateur corrige un téléphone erroné, lit « Fiche mise à
      // jour » et retrouve l'ancienne valeur au rechargement. En création,
      // une chaîne vide n'a rien à dire au backend.
      if (valeurBrute === '' && !isEdit) continue;
      const v = valeurBrute === '' ? null : valeurBrute;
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
    // §9 champs 22-27 : la cascade fait foi. Région (22) à département,
    // district, arrondissement et aire de santé (23-26) sont dénormalisés en
    // clair — ils portent les filtres et les statistiques du registre sans
    // remontée récursive dans le référentiel — et `quartierId` (27) rattache
    // la fiche au référentiel géographique.
    // Lus par type et non par position : l'ordre des niveaux a déjà changé (commune) et peut encore.
    const nomDe = (type: (typeof NIVEAUX_LOCALITE)[number]) => localisation.noms[NIVEAUX_LOCALITE.indexOf(type)];
    const nomRegion = nomDe('REGION');
    const nomDepartement = nomDe('DEPARTEMENT');
    const nomDistrict = nomDe('DISTRICT');
    const nomArrondissement = nomDe('ARRONDISSEMENT');
    const nomCommune = nomDe('COMMUNE');
    const nomAireSante = nomDe('AIRE_DE_SANTE');
    if (nomRegion) adresse.region = nomRegion;
    if (nomDepartement) adresse.departement = nomDepartement;
    if (nomDistrict) adresse.district = nomDistrict;
    if (nomArrondissement) adresse.arrondissement = nomArrondissement;
    if (nomCommune) adresse.commune = nomCommune;
    if (nomAireSante) adresse.aireSante = nomAireSante;
    const feuille = feuilleDe(localisation);
    if (feuille) adresse.quartierId = feuille;

    if (Object.keys(adresse).length) dto.adresse = adresse;
    if (Object.keys(bg).length) dto.backgroundProfessionnel = bg;

    // Champs personnalisés : seuls ceux qui s'affichent comptent. En édition, un champ
    // vidé part en null pour effacer la valeur ; en création, il n'a rien à dire.
    {
      const saisies: Record<string, unknown> = {};
      // Les champs de base servent aussi aux conditions (« s'affiche si le type de contrat est temporaire »).
      for (const [nom, v] of Object.entries(merged)) if (!nom.startsWith('cp_')) saisies[nom] = v;
      for (const c of champsPerso) saisies[c.cle] = merged[nomChamp(c.cle)];
      const perso: Record<string, unknown> = {};
      for (const c of champsPerso) {
        if (!c.actif || !conditionRemplie(c.condition, saisies)) continue;
        let v = saisies[c.cle];
        if (dayjs.isDayjs(v)) v = (v as ReturnType<typeof dayjs>).format('YYYY-MM-DD');
        if (estVide(v)) {
          if (isEdit) perso[c.cle] = null;
          continue;
        }
        perso[c.cle] = v;
      }
      if (Object.keys(perso).length) dto.champsPersonnalises = perso;
    }

    if (fosaId) dto.structureRattachementActuelleId = fosaId;
    // Liste vide envoyée en édition : retirer toutes les localités couvertes
    // est une modification légitime (§9 champ 34).
    if (zoneIds.length || isEdit) dto.zonesInterventionLocaliteIds = zoneIds;

    // Sur une fiche validée, le backend ouvre des demandes de modification et
    // ne sait le faire que pour des attributs scalaires : lui envoyer une
    // collection, une géométrie ou une colonne tableau déclenche un 400.
    // Comme le pré-remplissage recharge tout le contenu de la fiche, il faut
    // les retirer explicitement — sans quoi aucune fiche validée réelle ne
    // serait modifiable (§10 — Workflow).
    if (ficheValidee) {
      delete dto.zonesInterventionLocaliteIds;
      delete adresse.geolocalisationDomicile;
      delete bg.geolocalisationTravail;
      delete bg.competencesInformatiques;
      delete bg.competencesLinguistiques;
      if (!Object.keys(adresse).length) delete dto.adresse;
      if (!Object.keys(bg).length) delete dto.backgroundProfessionnel;
      return dto;
    }

    // Hors fiche validée, les collections sont envoyées en création comme en
    // édition : côté backend, une clé présente remplace la collection, une clé
    // absente la laisse inchangée. En édition on envoie donc aussi les listes
    // vides — sinon tout décocher n'effacerait rien, alors que l'interface
    // annoncerait la mise à jour.
    {
      const listeOuRien = <T,>(liste: T[]): T[] | undefined =>
        liste.length || isEdit ? liste : undefined;

      const categories = Object.entries(categorieSelections)
        .filter(([, v]) => v.checked)
        .map(([type, v]) => ({
          type,
          anneeDebut: v.anneeDebut ? v.anneeDebut.format('YYYY-MM-DD') : undefined,
          anneeFin: v.anneeFin ? v.anneeFin.format('YYYY-MM-DD') : undefined,
        }));
      dto.categories = listeOuRien(categories);

      const validations = Object.entries(moduleSelections)
        .filter(([, v]) => v.checked)
        .map(([moduleFormationId, v]) => ({ moduleFormationId, anneeValidation: v.anneeValidation }));
      if (anneeEnrolement || validations.length || isEdit) {
        dto.parcoursFormation = { anneeEnrolement, validations: validations.length ? validations : undefined };
      }

      const activites = Object.entries(activiteSelections).flatMap(([type, libelles]) =>
        libelles.map((libelle) => ({ type, libelle })),
      );
      dto.activites = listeOuRien(activites);

      dto.difficultes = listeOuRien(
        difficultesSelections.map((type) => ({ type })),
      );

      if (Object.keys(sup).length) dto.supervision = sup;
      if (Object.keys(contrat).length) dto.contrat = contrat;

      // §9 champs 48-49 — dotations en équipements et intrants
      dto.dotations = listeOuRien(
        dotationIds.map((ressourceId) => ({ ressourceId })),
      );

      // §9 champs 56-57 — besoin en renforcement de capacités. Répondre « Non »
      // doit vider les modules souhaités : laisser le champ 57 rempli alors
      // que le champ 56 vaut Non produirait une fiche contradictoire.
      if (besoinRenforcement !== undefined) dto.besoinRenforcement = besoinRenforcement;
      dto.besoinsRenforcementModuleIds = listeOuRien(
        besoinRenforcement ? modulesSouhaites : [],
      );
    }

    return dto;
  };

  const onFinish = async () => {
    try {
      setIsSubmitting(true);
      const dto = await buildDto();
      const options = { photoLocalId: photoLocale?.id };
      if (isEdit && id) {
        const resultat = await updateAgent(id, dto, options);
        // Pas de réseau : la modification est en file d'attente sur l'appareil.
        if (estEnFile(resultat)) {
          message.info(t('form.messages.queued'), 6);
          navigate(`/agents/${id}`);
          return;
        }
        const reponse = resultat as unknown as
          | { demandeCreee?: boolean; nombreAttributs?: number }
          | undefined;

        // Fiche déjà validée : le backend n'a rien modifié, il a ouvert des
        // demandes examinées au niveau attribut (§10 — Workflow).
        if (reponse?.demandeCreee) {
          const n = reponse.nombreAttributs ?? 0;
          message.success(t('form.messages.requestCreated', { count: n }), 6);
          navigate('/demandes');
          return;
        }
        message.success(t('form.messages.updated'));
        navigate(`/agents/${id}`);
      } else {
        const created = await createAgent(dto, options);
        if (estEnFile(created)) message.info(t('form.messages.queuedCreation'), 6);
        else message.success(t('form.messages.created'));
        navigate(`/agents/${created.id}`);
      }
    } catch (err: unknown) {
      const donnees = (err as any)?.response?.data;
      const fautifsBase = donnees?.champsBase as { cle: string; message: string }[] | undefined;
      if (fautifsBase?.length) {
        form.setFields(fautifsBase.map((f) => ({ name: f.cle, errors: [f.message] })));
        message.error(t('form.messages.customFieldsInvalid'));
        return;
      }
      const fautifs = donnees?.champsPersonnalises as { cle: string; message: string }[] | undefined;
      if (fautifs?.length) {
        // Le serveur nomme les champs personnalisés fautifs : on les signale sur le champ.
        form.setFields(fautifs.map((f) => ({ name: nomChamp(f.cle), errors: [f.message] })));
        message.error(t('form.messages.customFieldsInvalid'));
        return;
      }
      const msg = donnees?.message;
      message.error(msg ?? (isEdit ? t('form.messages.updateError') : t('form.messages.createError')));
    } finally {
      setIsSubmitting(false);
    }
  };

  const photoServeur = ((allValues.photoUrl as string) || (form.getFieldValue('photoUrl') as string)) as string;
  const photoProtegee = usePhoto(photoServeur);
  const [apercuEnvoye, setApercuEnvoye] = useState<string | null>(null);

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
        setPhotoLocale(null);
        // Une photo qu'on vient d'envoyer n'est rattachée à aucune fiche : le serveur ne la sert pas encore, on montre le fichier choisi.
        setApercuEnvoye(URL.createObjectURL(file as Blob));
        onSuccess?.(data);
        message.success(t('form.messages.photoUploaded'));
      } catch (err) {
        if (estErreurReseau(err)) {
          // Pas de réseau : la photo reste sur l'appareil et partira avec la fiche.
          const blob = file as File;
          const photoId = nouvelUuid();
          await ecrirePhoto(photoId, blob, blob.name || 'photo.jpg');
          setPhotoLocale({ id: photoId, apercu: URL.createObjectURL(blob) });
          onSuccess?.({ local: true });
          message.info(t('form.messages.photoQueued'));
        } else {
          onError?.(err as Error);
          message.error(t('form.messages.photoUploadFailed'));
        }
      } finally {
        setPhotoUploading(false);
      }
    },
  };

  const sp = {
    style: { borderRadius: 12, border: '1px solid #f3f4f6' },
    styles: { body: { padding: isMobile ? '16px' : '28px 32px' } },
  };

  if (isEdit && ficheIndisponible) {
    return (
      <Result
        status="warning"
        title={t('detail.offlineUnavailable.title')}
        subTitle={t('detail.offlineUnavailable.subtitle')}
        extra={<Button onClick={() => navigate('/agents')}>{t('detail.offlineUnavailable.back')}</Button>}
      />
    );
  }

  if (isEdit && (isLoading || !selected)) {
    return (
      <div style={{ paddingBottom: 40 }}>
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(`/agents`)} style={{ marginBottom: 20 }} />
        <Skeleton active paragraph={{ rows: 10 }} />
      </div>
    );
  }

  const photoUrl = photoLocale?.apercu ?? apercuEnvoye ?? photoProtegee;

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
                {photoUrl ? t('form.photo.change') : t('form.photo.add')}
              </Button>
            </Upload>
            <Form.Item name="photoUrl" noStyle><Input type="hidden" /></Form.Item>
          </Space>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="nomComplet" label={<span style={lbl}>{t('form.identification.fields.nomComplet.label')} <span style={{ color: '#c22127' }}>*</span></span>}
            rules={[{ required: true, message: t('form.identification.fields.nomComplet.required') }]}>
            <Input placeholder={t('form.identification.fields.nomComplet.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="prenom" label={<span style={lbl}>{t('form.identification.fields.prenom.label')}</span>}>
            <Input placeholder={t('form.identification.fields.prenom.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="petitNomLocal" name="petitNomLocal" label={<span style={lbl}>{t('form.identification.fields.petitNomLocal.label')}</span>}>
            <Input placeholder={t('form.identification.fields.petitNomLocal.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </FormItemBase>
        </Col>
        <Col xs={24} md={6}>
          <FormItemBase cle="sexe" name="sexe" label={<span style={lbl}>{t('form.identification.fields.sexe.label')}</span>}>
            <Select placeholder={t('form.identification.fields.sexe.placeholder')} size="large">
              {SEXE.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </FormItemBase>
        </Col>
        <Col xs={24} md={6}>
          <FormItemBase cle="dateNaissance" name="dateNaissance" label={<span style={lbl}>{t('form.identification.fields.dateNaissance.label')}</span>}>
            <DatePicker style={{ width: '100%', borderRadius: 8 }} size="large" format="DD/MM/YYYY" placeholder={t('form.identification.fields.dateNaissance.placeholder')} />
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="villeNaissance" name="villeNaissance" label={<span style={lbl}>{t('form.identification.fields.villeNaissance.label')}</span>}>
            <Input placeholder={t('form.identification.fields.villeNaissance.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="regionNaissance" name="regionNaissance" label={<span style={lbl}>{t('form.identification.fields.regionNaissance.label')}</span>}>
            <Select placeholder={t('form.identification.fields.regionNaissance.placeholder')} size="large" allowClear>
              {REGIONS.map((r) => <Option key={r} value={r}>{r}</Option>)}
            </Select>
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="nomMere" name="nomMere" label={<span style={lbl}>{t('form.identification.fields.nomMere.label')}</span>}>
            <Input placeholder={t('form.identification.fields.nomMere.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="regionOrigineDuPere" name="regionOrigineDuPere" label={<span style={lbl}>{t('form.identification.fields.regionOrigineDuPere.label')}</span>}>
            <Select placeholder={t('form.identification.fields.regionOrigineDuPere.placeholder')} size="large" allowClear>
              {REGIONS.map((r) => <Option key={r} value={r}>{r}</Option>)}
            </Select>
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="statutMatrimonial" name="statutMatrimonial" label={<span style={lbl}>{t('form.identification.fields.statutMatrimonial.label')}</span>}>
            <Select placeholder={t('form.identification.fields.statutMatrimonial.placeholder')} size="large">
              {STATUT_MATRIMONIAL.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </FormItemBase>
        </Col>
        <Col xs={24} md={6}>
          <FormItemBase cle="nombreEnfants" name="nombreEnfants" label={<span style={lbl}>{t('form.identification.fields.nombreEnfants.label')}</span>}>
            <InputNumber min={0} style={{ width: '100%' }} size="large" />
          </FormItemBase>
        </Col>
        <Col xs={24} md={6}>
          <FormItemBase cle="conditionPhysique" name="conditionPhysique" label={<span style={lbl}>{t('form.identification.fields.conditionPhysique.label')}</span>}>
            <Select placeholder={t('form.identification.fields.conditionPhysique.placeholder')} size="large">
              {CONDITION_PHYSIQUE.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="telephone" name="telephone" label={<span style={lbl}>{t('form.identification.fields.telephone.label')}</span>}
            rules={[{ pattern: /^[0-9+\s()-]{8,20}$/, message: t('form.identification.fields.telephone.invalid') }]}>
            <Input placeholder={t('form.identification.fields.telephone.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="telephoneSecondaire" name="telephoneSecondaire" label={<span style={lbl}>{t('form.identification.fields.telephoneSecondaire.label')}</span>}>
            <Input placeholder={t('form.identification.fields.telephoneSecondaire.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="email" name="email" label={<span style={lbl}>{t('form.identification.fields.email.label')}</span>}
            rules={[{ type: 'email', message: t('form.identification.fields.email.invalid') }]}>
            <Input placeholder={t('form.identification.fields.email.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="numeroCNI" name="numeroCNI" label={<span style={lbl}>{t('form.identification.fields.numeroCNI.label')}</span>}>
            <Input placeholder={t('form.identification.fields.numeroCNI.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </FormItemBase>
        </Col>
        <Col xs={24} md={6}>
          <FormItemBase cle="dateDelivranceCNI" name="dateDelivranceCNI" label={<span style={lbl}>{t('form.identification.fields.dateDelivranceCNI.label')}</span>}>
            <DatePicker style={{ width: '100%', borderRadius: 8 }} size="large" format="DD/MM/YYYY" placeholder={t('form.datePlaceholder')} />
          </FormItemBase>
        </Col>
        <Col xs={24} md={6}>
          <FormItemBase cle="numeroMinfi" name="numeroMinfi" label={<span style={lbl}>{t('form.identification.fields.numeroMinfi.label')}</span>}>
            <Input placeholder={t('form.identification.fields.numeroMinfi.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </FormItemBase>
        </Col>
      </Row>

      {/* Catégories cumulables (§9 champs 19-20) — éditables en création comme
          en modification : une fiche existante peut légitimement ajouter ou
          retirer une catégorie (ex. un ASCP devenant aussi APS), et le
          pré-remplissage de categorieSelections en édition (cf. useEffect
          ci-dessus) attend cette section montée pour être visible. */}
      <>
          <Divider />
          <span style={sectionTitle}>{t('form.identification.categories.title')} <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>{t('form.identification.categories.hint')}</Text></span>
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
                          <DatePicker picker="year" placeholder={t('form.identification.categories.yearStartPlaceholder')} style={{ width: '100%' }}
                            value={sel.anneeDebut}
                            onChange={(d) => setCategorieSelections((prev) => ({
                              ...prev, [c.value]: { ...sel, anneeDebut: d ?? undefined },
                            }))}
                          />
                        </Col>
                        <Col span={12}>
                          <DatePicker picker="year" placeholder={t('form.identification.categories.yearEndPlaceholder')} style={{ width: '100%' }}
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
    </Card>
  );

  const localisationSection = (
    <Card key="local" {...sp}>
      <Row gutter={[20, 4]}>
        <Col xs={24}>
          <span style={sectionTitle}>
            {t('form.localisation.rattachement.title')}{' '}
            <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>
              {t('form.localisation.rattachement.hint')}
            </Text>
          </span>
          <LocalisationCascade
            value={localisation}
            onChange={setLocalisation}
            regionRequise
          />
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="adresse_quartierDomicile" name="adresse_quartierDomicile" label={<span style={lbl}>{t('form.localisation.quartier.label')}</span>}>
            <Input placeholder={t('form.localisation.quartier.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ ...lbl, marginBottom: 8 }}>
              {t('form.localisation.fosa.label')}{' '}
              <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>{t('form.localisation.fosa.hint')}</Text>
            </div>
            <Select
              size="large"
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              value={fosaId}
              onChange={setFosaId}
              placeholder={t('form.localisation.fosa.placeholder')}
              options={structures.map((s) => ({ value: s.id, label: s.nom }))}
              notFoundContent={
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t('form.localisation.fosa.empty')}
                </Text>
              }
            />
          </div>
        </Col>
        <Col xs={24}>
          <div style={{ marginBottom: 24 }}>
            <div style={{ ...lbl, marginBottom: 8 }}>
              {t('form.localisation.zone.label')}{' '}
              <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>
                {t('form.localisation.zone.hint')}
              </Text>
            </div>
            <Select
              mode="multiple"
              size="large"
              style={{ width: '100%' }}
              value={zoneIds}
              onChange={setZoneIds}
              filterOption={false}
              onSearch={rechercherLocalites}
              placeholder={t('form.localisation.zone.placeholder')}
              options={zoneOptions.map((l) => ({ value: l.id, label: l.nom }))}
              notFoundContent={
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {t('form.localisation.zone.empty')}
                </Text>
              }
            />
          </div>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="adresse_geolocalisationDomicile_lat" label={<span style={lbl}>{t('form.localisation.latDomicile.label')}</span>}>
            <InputNumber style={{ width: '100%' }} size="large" step={0.000001} placeholder={t('form.localisation.latDomicile.placeholder')} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <Form.Item name="adresse_geolocalisationDomicile_lng" label={<span style={lbl}>{t('form.localisation.lngDomicile.label')}</span>}>
            <InputNumber style={{ width: '100%' }} size="large" step={0.000001} placeholder={t('form.localisation.lngDomicile.placeholder')} />
          </Form.Item>
        </Col>
        <Col xs={24}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {t('form.localisation.footnote')}
          </Text>
        </Col>
      </Row>
    </Card>
  );

  const backgroundSection = (
    <Card key="bg" {...sp}>
      <Row gutter={[20, 4]}>
        <Col xs={24} md={12}>
          <FormItemBase cle="bg_niveauScolaire" name="bg_niveauScolaire" label={<span style={lbl}>{t('form.background.fields.niveauScolaire.label')}</span>}>
            <Select placeholder={t('form.background.fields.niveauScolaire.placeholder')} size="large">
              {NIVEAU_SCOLAIRE.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="bg_professionPrincipale" name="bg_professionPrincipale" label={<span style={lbl}>{t('form.background.fields.professionPrincipale.label')}</span>}>
            {/* Liste de départ non officielle (voir PROFESSIONS_COURANTES) + saisie libre,
                en attendant la nomenclature INS visée par le cahier des charges §9 champ 36. */}
            <AutoComplete
              options={PROFESSIONS_COURANTES}
              filterOption={(input, option) =>
                (option?.value ?? '').toString().toLowerCase().includes(input.toLowerCase())
              }
              placeholder={t('form.background.fields.professionPrincipale.placeholder')}
              size="large"
              style={{ width: '100%' }}
            />
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="bg_lieuTravailPrincipal" name="bg_lieuTravailPrincipal" label={<span style={lbl}>{t('form.background.fields.lieuTravailPrincipal.label')}</span>}>
            <Input placeholder={t('form.background.fields.lieuTravailPrincipal.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </FormItemBase>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="bg_geolocalisationTravail_lat" label={<span style={lbl}>{t('form.background.fields.latTravail.label')}</span>}>
            <InputNumber style={{ width: '100%' }} size="large" step={0.000001} />
          </Form.Item>
        </Col>
        <Col xs={24} md={6}>
          <Form.Item name="bg_geolocalisationTravail_lng" label={<span style={lbl}>{t('form.background.fields.lngTravail.label')}</span>}>
            <InputNumber style={{ width: '100%' }} size="large" step={0.000001} />
          </Form.Item>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="bg_langueLocalePrincipale" name="bg_langueLocalePrincipale" label={<span style={lbl}>{t('form.background.fields.langueLocalePrincipale.label')}</span>}>
            <Input placeholder={t('form.background.fields.langueLocalePrincipale.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </FormItemBase>
        </Col>
        <Col xs={24} md={12}>
          <FormItemBase cle="bg_autresLanguesLocales" name="bg_autresLanguesLocales" label={<span style={lbl}>{t('form.background.fields.autresLanguesLocales.label')}</span>}>
            <Input placeholder={t('form.background.fields.autresLanguesLocales.placeholder')} size="large" style={{ borderRadius: 8 }} />
          </FormItemBase>
        </Col>
        <Col xs={24}>
          <FormItemBase cle="bg_competencesInformatiques" name="bg_competencesInformatiques" label={<span style={lbl}>{t('form.background.competencesInformatiquesLabel')}</span>}>
            <Checkbox.Group>
              <Row gutter={[8, 8]}>
                {COMPETENCES_INFORMATIQUES.map((c) => (
                  <Col key={c} xs={24} sm={12} md={8}>
                    <Checkbox value={c}>{c}</Checkbox>
                  </Col>
                ))}
              </Row>
            </Checkbox.Group>
          </FormItemBase>
        </Col>
        <Col xs={24}>
          <FormItemBase cle="bg_competencesLinguistiques" name="bg_competencesLinguistiques" label={<span style={lbl}>{t('form.background.competencesLinguistiquesLabel')}</span>}>
            <Checkbox.Group>
              <Row gutter={[8, 8]}>
                {COMPETENCES_LINGUISTIQUES.map((c) => (
                  <Col key={c} xs={24} sm={12} md={8}>
                    <Checkbox value={c}>{c}</Checkbox>
                  </Col>
                ))}
              </Row>
            </Checkbox.Group>
          </FormItemBase>
        </Col>
      </Row>
    </Card>
  );

  const formationSection = (
    <Card key="formation" {...sp}>
      <Row gutter={[20, 12]}>
        <Col xs={24} md={8}>
          <div style={sectionTitle}>{t('form.formation.anneeEnrolement.label')}</div>
          <InputNumber
            style={{ width: '100%' }} size="large" min={1990} max={2100}
            placeholder={t('form.formation.anneeEnrolement.placeholder')} value={anneeEnrolement}
            onChange={(v) => setAnneeEnrolement(v ?? undefined)}
          />
        </Col>
        <Col xs={24}>
          <Divider />
          <span style={sectionTitle}>{t('form.formation.modules.title')} <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>{t('form.formation.modules.hint')}</Text></span>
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
                      <DatePicker picker="year" placeholder={t('form.formation.modules.yearPlaceholder')} style={{ width: '100%', marginTop: 8 }}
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
              <Col xs={24}><Text type="secondary">{t('form.formation.modules.loading')}</Text></Col>
            )}
          </Row>
        </Col>

        {/* §9 champs 48-49 — dotations en équipements et intrants */}
        {CATEGORIES_RESSOURCE.map(({ cle, titreKey }) => {
          const liste = ressources.filter((r) => r.categorie === cle);
          if (liste.length === 0) return null;
          return (
            <Col xs={24} key={cle}>
              <Divider />
              <span style={sectionTitle}>{t(titreKey)}</span>
              <Checkbox.Group
                value={dotationIds.filter((rid) => liste.some((r) => r.id === rid))}
                onChange={(vals) => {
                  // Ne réécrit que la catégorie affichée : l'autre liste garde
                  // ses coches.
                  const autres = dotationIds.filter((rid) => !liste.some((r) => r.id === rid));
                  setDotationIds([...autres, ...(vals as string[])]);
                }}
              >
                <Row gutter={[8, 8]}>
                  {liste.map((r) => (
                    <Col xs={24} sm={12} md={8} key={r.id}>
                      <Checkbox value={r.id}>{r.nom}</Checkbox>
                    </Col>
                  ))}
                </Row>
              </Checkbox.Group>
            </Col>
          );
        })}

        {/* §9 champs 56-57 — besoins en renforcement de capacités */}
        <Col xs={24}>
          <Divider />
          <span style={sectionTitle}>
            {t('form.formation.renforcement.title')}{' '}
            <Text type="secondary" style={{ fontWeight: 400, fontSize: 12 }}>{t('form.formation.renforcement.hint')}</Text>
          </span>
          <Select
            size="large"
            style={{ width: 240 }}
            allowClear
            placeholder={t('form.formation.renforcement.placeholder')}
            value={besoinRenforcement}
            onChange={(v?: boolean) => {
              setBesoinRenforcement(v);
              if (!v) setModulesSouhaites([]);
            }}
            options={[
              { value: true, label: t('form.formation.renforcement.yes') },
              { value: false, label: t('form.formation.renforcement.no') },
            ]}
          />
          {besoinRenforcement && (
            <div style={{ marginTop: 12 }}>
              <div style={{ ...lbl, marginBottom: 8 }}>{t('form.formation.renforcement.modulesSouhaitesLabel')}</div>
              <Checkbox.Group
                value={modulesSouhaites}
                onChange={(vals) => setModulesSouhaites(vals as string[])}
              >
                <Row gutter={[8, 8]}>
                  {modules.map((m) => (
                    <Col xs={24} md={12} key={m.id}>
                      <Checkbox value={m.id}>{m.libelle}</Checkbox>
                    </Col>
                  ))}
                </Row>
              </Checkbox.Group>
            </div>
          )}
        </Col>
      </Row>
    </Card>
  );

  const suiviSection = (
    <Card key="suivi" {...sp}>
      <Row gutter={[20, 4]}>
        <Col xs={24} md={8}>
          <Form.Item name="statutFonctionnel" label={<span style={lbl}>{t('form.suivi.statut.label')}</span>}>
            <Select placeholder={t('form.suivi.statut.placeholder')} size="large">
              {STATUT_ASC.map((s) => <Option key={s.value} value={s.value}>{s.label}</Option>)}
            </Select>
          </Form.Item>
        </Col>
        <Col xs={24} md={8}>
          <FormItemBase cle="dateEffetStatut" name="dateEffetStatut" label={<span style={lbl}>{t('form.suivi.dateEffet.label')}</span>}>
            <DatePicker style={{ width: '100%', borderRadius: 8 }} size="large" format="DD/MM/YYYY" placeholder={t('form.datePlaceholder')} />
          </FormItemBase>
        </Col>

        {/* Sections V complètes en création comme en édition : une supervision
            ou un contrat saisis à tort devaient jusqu'ici rester tels quels. */}
        <>
            <Col xs={24}><Divider style={{ margin: '4px 0 12px' }} /></Col>
            <Col xs={24}><span style={sectionTitle}>{t('form.suivi.supervision.title')}</span></Col>
            <Col xs={24} md={8}>
              <FormItemBase cle="sup_frequence" name="sup_frequence" label={<span style={lbl}>{t('form.suivi.supervision.frequence.label')}</span>}>
                <Select placeholder={t('form.suivi.supervision.frequence.placeholder')} size="large" allowClear>
                  {FREQUENCE_SUPERVISION.map((f) => <Option key={f} value={f}>{f}</Option>)}
                </Select>
              </FormItemBase>
            </Col>
            <Col xs={24} md={8}>
              <FormItemBase cle="sup_dateDerniereSupervision" name="sup_dateDerniereSupervision" label={<span style={lbl}>{t('form.suivi.supervision.dateDerniere.label')}</span>}>
                <DatePicker style={{ width: '100%' }} size="large" format="DD/MM/YYYY" placeholder={t('form.datePlaceholder')} />
              </FormItemBase>
            </Col>
            <Col xs={24} md={8}>
              <FormItemBase cle="sup_entiteSuperviseuse" name="sup_entiteSuperviseuse" label={<span style={lbl}>{t('form.suivi.supervision.entite.label')}</span>}>
                <Input placeholder={t('form.suivi.supervision.entite.placeholder')} size="large" style={{ borderRadius: 8 }} />
              </FormItemBase>
            </Col>
            {/* §9 champ 61 — profil du superviseur (ex. Infirmier chef de
                poste, RESP-CSI…) : distinct de l'entité superviseuse (champ
                60), qui nomme la structure et non la personne/fonction. */}
            <Col xs={24} md={8}>
              <FormItemBase cle="sup_profilSuperviseur" name="sup_profilSuperviseur" label={<span style={lbl}>{t('form.suivi.supervision.profil.label')}</span>}>
                <Input placeholder={t('form.suivi.supervision.profil.placeholder')} size="large" style={{ borderRadius: 8 }} />
              </FormItemBase>
            </Col>

            <Col xs={24}><Divider style={{ margin: '4px 0 12px' }} /></Col>
            <Col xs={24}><span style={sectionTitle}>{t('form.suivi.contrat.title')}</span></Col>
            <Col xs={24} md={8}>
              <FormItemBase cle="contrat_motivationFinanciere" name="contrat_motivationFinanciere" label={<span style={lbl}>{t('form.suivi.contrat.motivationFinanciere.label')}</span>} valuePropName="checked">
                <Checkbox>{t('form.suivi.contrat.motivationFinanciere.checkbox')}</Checkbox>
              </FormItemBase>
            </Col>
            <Col xs={24} md={8}>
              <FormItemBase cle="contrat_montantMensuel" name="contrat_montantMensuel" label={<span style={lbl}>{t('form.suivi.contrat.montantMensuel.label')}</span>}>
                <InputNumber style={{ width: '100%' }} size="large" min={0} />
              </FormItemBase>
            </Col>
            <Col xs={24} md={8}>
              <FormItemBase cle="contrat_contractualise" name="contrat_contractualise" label={<span style={lbl}>{t('form.suivi.contrat.contractualise.label')}</span>} valuePropName="checked">
                <Checkbox>{t('form.suivi.contrat.contractualise.checkbox')}</Checkbox>
              </FormItemBase>
            </Col>
            <Col xs={24} md={8}>
              <FormItemBase cle="contrat_organisationContractuelle" name="contrat_organisationContractuelle" label={<span style={lbl}>{t('form.suivi.contrat.organisation.label')}</span>}>
                <Input size="large" style={{ borderRadius: 8 }} />
              </FormItemBase>
            </Col>
            <Col xs={24} md={8}>
              <FormItemBase cle="contrat_typeContrat" name="contrat_typeContrat" label={<span style={lbl}>{t('form.suivi.contrat.type.label')}</span>}>
                <Select placeholder={t('form.suivi.contrat.type.placeholder')} size="large" allowClear>
                  {TYPE_CONTRAT.map((tc) => <Option key={tc.value} value={tc.value}>{tc.label}</Option>)}
                </Select>
              </FormItemBase>
            </Col>
            <Col xs={24} md={8}>
              <FormItemBase cle="contrat_debutPriseEnCharge" name="contrat_debutPriseEnCharge" label={<span style={lbl}>{t('form.suivi.contrat.debut.label')}</span>}>
                <DatePicker style={{ width: '100%' }} size="large" format="DD/MM/YYYY" placeholder={t('form.datePlaceholder')} />
              </FormItemBase>
            </Col>
            <Col xs={24} md={8}>
              <FormItemBase cle="contrat_finContrat" name="contrat_finContrat" label={<span style={lbl}>{t('form.suivi.contrat.fin.label')}</span>}>
                <DatePicker style={{ width: '100%' }} size="large" format="DD/MM/YYYY" placeholder={t('form.datePlaceholder')} />
              </FormItemBase>
            </Col>

            <Col xs={24}><Divider style={{ margin: '4px 0 12px' }} /></Col>
            <Col xs={24}><span style={sectionTitle}>{t('form.suivi.activites.title')}</span></Col>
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
              <span style={sectionTitle}>{t('form.suivi.difficultes.title')}</span>
              <Checkbox.Group value={difficultesSelections} onChange={(vals) => setDifficultesSelections(vals as string[])}>
                <Row gutter={[8, 8]}>
                  {DIFFICULTES.map((d) => (
                    <Col xs={24} sm={12} md={8} key={d}><Checkbox value={d}>{d}</Checkbox></Col>
                  ))}
                </Row>
              </Checkbox.Group>
            </Col>
        </>
      </Row>
    </Card>
  );

  const sections = [
    identificationSection, localisationSection, backgroundSection,
    formationSection, suiviSection,
  ];

  return (
    <div style={{ paddingBottom: 60, maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: isMobile ? 16 : 28 }}>
        <Button icon={<ArrowLeftOutlined />}
          onClick={() => navigate(isEdit && id ? `/agents/${id}` : '/agents')} />
        <div>
          <Title level={isMobile ? 4 : 3} style={{ margin: 0 }}>
            {isEdit ? t('form.header.titleEdit') : t('form.header.titleCreate')}
          </Title>
          {!isMobile && (
            <Text type="secondary" style={{ fontSize: 13 }}>
              {t('form.header.subtitle', { count: STEPS.length })}
            </Text>
          )}
        </div>
      </div>

      {!screens.lg ? (
        /* En dessous de lg (992px), 5 colonnes horizontales n'ont pas la
           place pour les titres d'étape (cf. STEPS ci-dessus pour les
           descriptions) : indicateur compact jusqu'en tablette incluse. */
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          marginBottom: 16, padding: '10px 14px',
          background: '#fff', borderRadius: 10, border: '1px solid #f3f4f6',
        }}>
          <div style={{
            width: 28, height: 28, borderRadius: '50%',
            background: BRAND.primaire, color: '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 13, fontWeight: 700, flexShrink: 0,
          }}>
            {current + 1}
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 13 }}>{STEPS[current].title}</div>
            <div style={{ fontSize: 11, color: '#9ca3af' }}>
              {t('form.mobileStep', { current: current + 1, total: STEPS.length })}
            </div>
          </div>
          {/* Mini progress dots */}
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
            {STEPS.map((_, i) => (
              <div key={i} style={{
                width: i === current ? 20 : 8, height: 8, borderRadius: 4,
                background: i <= current ? BRAND.primaire : '#e5e7eb',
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
        {ficheValidee && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16, borderRadius: 10 }}
            message={t('form.validatedAlert.message')}
            description={
              <>
                <div style={{ marginBottom: 12, fontSize: 13 }}>
                  {t('form.validatedAlert.description')}
                </div>
                <Form.Item name="motif" style={{ marginBottom: 0 }}
                  label={<span style={lbl}>{t('form.validatedAlert.motifLabel')}</span>}>
                  <Input.TextArea rows={2} placeholder={t('form.validatedAlert.motifPlaceholder')} />
                </Form.Item>
              </>
            }
          />
        )}
        {sections[current]}
        <ChampsPersonnalises
          section={SECTIONS_FORMULAIRE[current]}
          form={form}
          autres={allValues}
        />

        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          marginTop: 20, paddingTop: 16, borderTop: '1px solid #f3f4f6',
          gap: 8,
        }}>
          <Button onClick={prevStep} disabled={current === 0}
            icon={<ArrowLeftOutlined />} size={isMobile ? 'middle' : 'large'}
            style={{ borderRadius: 8 }}>
            {!isMobile && t('form.nav.previous')}
          </Button>
          <Space size={8}>
            {!isMobile && (
              <Text type="secondary" style={{ fontSize: 12 }}>{current + 1} / {STEPS.length}</Text>
            )}
            {current < STEPS.length - 1 ? (
              <Button type="primary" onClick={nextStep}
                icon={<ArrowRightOutlined />}
                size={isMobile ? 'middle' : 'large'}
                style={{ borderRadius: 8, background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }}>
                {t('form.nav.next')}
              </Button>
            ) : (
              <Button type="primary" onClick={onFinish} loading={isSubmitting}
                icon={<SaveOutlined />} size={isMobile ? 'middle' : 'large'}
                style={{ borderRadius: 8, background: BRAND.primaire, borderColor: BRAND.primaire, color: BRAND.encre }}>
                {t('form.nav.save')}
              </Button>
            )}
          </Space>
        </div>
      </Form>
    </div>
  );
}

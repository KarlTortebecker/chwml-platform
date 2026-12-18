/**
 * Fichier de configuration unique pour le module "Couverture en ASC".
 * Permet le passage aux données réelles sans aucune modification de code.
 */

import { type SubdivisionLevel } from '../types';
import { urlCouverture } from '../acces';

export interface NormativeClassDef {
  id: string;
  label: string;
  labelEn: string;
  shortLabel: string;
  shortLabelEn: string;
  color: string;
}

export interface AscCategoryDef {
  field: string;
  label: string;
  labelEn: string;
  shortLabel: string;
  shortLabelEn: string;
  description: string;
  color: string;
}

export interface FixedClassDef {
  id: string;
  min: number;
  max: number;
  label: string;
  labelEn: string;
  color: string;
}

export interface PriorityLevelDef {
  id: string;
  label: string;
  labelEn: string;
  color: string;
  description: string;
  descriptionEn: string;
}

export const COVERAGE_CONFIG = {
  // Niveau arrondissement activé (Série 3 et Vue 4 nécessitent ce niveau)
  ENABLE_ARRONDISSEMENTS: true,

  // Noms uniques des champs dans les GeoJSON (aucun doublon ni variante)
  FIELDS: {
    // Effectifs actifs
    EFF_TOT_A: 'EFF_TOT_A',
    EFF_ASCP_A: 'EFF_ASCP_A',
    EFF_ACC_A: 'EFF_ACC_A',
    EFF_APS_A: 'EFF_APS_A',
    EFF_PE_A: 'EFF_PE_A',
    EFF_MM_A: 'EFF_MM_A',
    EFF_RC_A: 'EFF_RC_A',
    EFF_OTH_A: 'EFF_OTH_A',

    // Inactifs (présents aux niveaux districts, depts, régions — absents aux aires et arrond)
    EFF_TOT_I: 'EFF_TOT_I',
    PCT_INACT: 'PCT_INACT',

    // Couverture normative
    RATIO_ASCP: 'RATIO_ASCP',
    RATIO_TOT: 'RATIO_TOT',
    CLASSE_CVG: 'CLASSE_CVG',
    TAUX_COUVERTURE: 'TAUX_COUVERTURE',
    NB_AIRES_COUVERTES: 'NB_AIRES_COUVERTES',
    NB_AIRES_NON_RESOLUES: 'NB_AIRES_NON_RESOLUES',

    // Population
    // - aires de santé : popTotal (emprise sanitaire)
    // - districts / depts / régions : POP_TOT (pop. agrégée depuis aires)
    // - arrondissements : POP_TOT absent, fallback sur popTotal
    POP_TOT_UPPER: 'POP_TOT',
    POP_TOTAL_AIRES: 'popTotal',

    // AccessMod — suffixe _60 aux niveaux agrégés, sans suffixe aux aires
    POP_COVERED_PCT_AIRES: 'popCoveredPercent',
    POP_COVERED_PCT_UPPER: 'popCoveredPercent_60',
    POP_UNCOVERED_PCT: 'popUncoveredPercent',
    POP_TRAVEL_TIME_AIRES: 'popTravelTime',
    POP_TRAVEL_TIME_UPPER: 'popTravelTime_60',

    // Milieu de résidence (aires de santé seulement)
    CATEGORIE_AS: 'Categorie_AS',

    // Nombre d'aires agrégées
    NB_AIRES: 'NB_AIRES',

    // Nouveaux champs (mise à jour base de données)
    // ASCp Non Recrutés / Anciens Non Recrutés (aires_sante + districts_sante)
    EFF_ASCP_NR: 'EFF_ASCP_NR',
    EFF_ASCP_ANR: 'EFF_ASCP_ANR',
    // Statut de la source de données (aires_sante uniquement)
    STATUT_SRC: 'STATUT_SRC',
    // Population 2026 et population zone de santé type 1 (districts_sante uniquement)
    POP_2026: 'Pop_2026',
    POP_TOT_ZS1: 'popTot_ZS1',
    // Nombre de districts (regions + departements uniquement)
    NB_DISTRICTS: 'NB_DISTRICTS',
  },

  // Champs officiels contenant les noms d'entités par niveau
  NAME_FIELDS: {
    regions: 'NAME_1',
    departements: 'NAME_2',
    arrondissements: 'NAME_3',
    districts_sante: 'District_S',
    aires_sante: 'Nom_AS',
  } as Record<SubdivisionLevel, string>,

  // Fichiers GeoJSON associés aux niveaux de découpage
  // LMASC : couches servies par l'API, effectifs calculés depuis le registre
  // (point d'intégration prévu par la documentation de migration, §5.4).
  GEOJSON_FILES: {
    regions: urlCouverture('regions'),
    departements: urlCouverture('departements'),
    arrondissements: urlCouverture('arrondissements'),
    districts_sante: urlCouverture('districts_sante'),
    aires_sante: urlCouverture('aires_sante'),
  } as Record<SubdivisionLevel, string>,

  // Catégories d'effectifs actifs pour la Carte 1
  ASC_CATEGORIES: [
    {
      field: 'EFF_TOT_A',
      label: 'Tous les ASC actifs',
      labelEn: 'All active CHWs',
      shortLabel: 'Total actifs',
      shortLabelEn: 'Total active',
      description: 'Ensemble des acteurs de santé communautaire actifs',
      color: '#0284c7',
    },
    {
      field: 'EFF_ASCP_A',
      label: 'ASC polyvalents (ASCp)',
      labelEn: 'Versatile CHWs (ASCp)',
      shortLabel: 'ASCp',
      shortLabelEn: 'ASCp',
      description: 'Agents de Santé Communautaire Polyvalents',
      color: '#f6ca6a',
    },
    {
      field: 'EFF_ACC_A',
      label: 'Agents de Communication et Relais (ACCRA)',
      labelEn: 'Community Communication & Relay Agents (ACCRA)',
      shortLabel: 'ACCRA',
      shortLabelEn: 'ACCRA',
      description: 'Agents de communication communautaire et relais associés',
      color: '#8b5cf6',
    },
    {
      field: 'EFF_APS_A',
      label: 'Agents Polyvalents de Santé (APS)',
      labelEn: 'Versatile Health Agents (APS)',
      shortLabel: 'APS',
      shortLabelEn: 'APS',
      description: 'Agents de promotion et prévention de santé',
      color: '#0d9488',
    },
    {
      field: 'EFF_PE_A',
      label: 'Pairs Éducateurs (PE)',
      labelEn: 'Peer Educators (PE)',
      shortLabel: 'Pairs éducateurs',
      shortLabelEn: 'Peer educators',
      description: 'Sensibilisation ciblée par les pairs',
      color: '#f59e0b',
    },
    {
      field: 'EFF_MM_A',
      label: 'Mères Mentors (MM)',
      labelEn: 'Mentor Mothers (MM)',
      shortLabel: 'Mères mentors',
      shortLabelEn: 'Mentor mothers',
      description: 'Santé maternelle et infantile',
      color: '#ec4899',
    },
    {
      field: 'EFF_RC_A',
      label: 'Relais Communautaires (RC)',
      labelEn: 'Community Relays (RC)',
      shortLabel: 'Relais communautaires',
      shortLabelEn: 'Community relays',
      description: 'Mobilisation et orientation communautaire',
      color: '#64748b',
    },
    {
      field: 'EFF_OTH_A',
      label: 'Autre',
      labelEn: 'Other',
      shortLabel: 'Autre',
      shortLabelEn: 'Other',
      description: 'Autres acteurs de santé communautaire actifs',
      color: '#a855f7',
    },
  ] as AscCategoryDef[],

  // Classes normatives de couverture en ASCp (Carte 2a, niveau aires de santé)
  // 4 classes : couverte | sous_couverte | aucun_ascp_actif | donnee_manquante
  NORMATIVE_CLASSES: {
    couverte: {
      id: 'couverte',
      label: '1 ASCp pour ≤ 1 000 habitants : conforme',
      labelEn: '1 CHWp per ≤ 1,000 inhabitants: compliant',
      shortLabel: 'Conforme (1 ASCp / ≤ 1 000 hab.)',
      shortLabelEn: 'Compliant (1 CHWp / ≤ 1,000 pop.)',
      color: '#16a34a',
    },
    sous_couverte: {
      id: 'sous_couverte',
      label: '1 ASCp pour ≥ 2 500 habitants : sous-couverte',
      labelEn: '1 CHWp per ≥ 2,500 inhabitants: under-covered',
      shortLabel: 'Sous-couverte (1 ASCp / ≥ 2 500 hab.)',
      shortLabelEn: 'Under-covered (1 CHWp / ≥ 2,500 pop.)',
      color: '#dc2626',
    },
    aucun_ascp_actif: {
      id: 'aucun_ascp_actif',
      label: 'Aucun ASCp actif',
      labelEn: 'No active CHWp',
      shortLabel: 'Aucun ASCp actif',
      shortLabelEn: 'No active CHWp',
      color: '#7f1d1d',
    },
    donnee_manquante: {
      id: 'donnee_manquante',
      label: 'Données non disponibles',
      labelEn: 'Data not available',
      shortLabel: 'Données non disponibles',
      shortLabelEn: 'Data not available',
      color: '#94a3b8',
    },
  } as Record<string, NormativeClassDef>,

  // Style des zones sans données (règle commune : gris hachuré)
  NO_DATA_STYLE: {
    color: '#94a3b8',
    fillColor: '#f1f5f9',
    fillOpacity: 0.85,
    weight: 1.5,
    dashArray: '3, 4',
    label: 'Données non disponibles',
    labelEn: 'Data not available',
  },

  // Paramètre d'effectif minimum pour le calcul fiable du pourcentage d'inactifs (Carte 3b)
  MIN_TOTAL_ASC_FOR_PCT: 5,

  // Palette séquentielle pour la Carte 2b (RATIO_TOT : 5 quantiles, clair = peu d'hab/ASC, foncé = beaucoup)
  RATIO_TOT_PALETTE: [
    '#eff6ff', // Q1 (0-20%) : très clair
    '#bfdbfe', // Q2 (20-40%) : bleu clair
    '#60a5fa', // Q3 (40-60%) : bleu moyen
    '#2563eb', // Q4 (60-80%) : bleu soutenu
    '#1e3a8a', // Q5 (80-100%) : bleu très foncé
  ],

  // Couleur distinctive pour les symboles proportionnels des ASC inactifs (Carte 3a)
  INACTIVE_CIRCLES_COLOR: '#c2410c',

  // Seuils fixes pour la Carte 3b (% d'inactifs)
  PCT_INACT_CLASSES: [
    { id: 'p1', min: 0, max: 10, label: 'Moins de 10 %', labelEn: 'Less than 10%', color: '#fef3c7' },
    { id: 'p2', min: 10, max: 20, label: '10 à 19 %', labelEn: '10–19%', color: '#fcd34d' },
    { id: 'p3', min: 20, max: 30, label: '20 à 29 %', labelEn: '20–29%', color: '#fb923c' },
    { id: 'p4', min: 30, max: 50, label: '30 à 49 %', labelEn: '30–49%', color: '#ea580c' },
    { id: 'p5', min: 50, max: 100, label: '50 % et plus', labelEn: '50% and over', color: '#b91c1c' },
  ],

  // Style des entités avec effectif trop faible (< 5 ASC au total)
  LOW_ASC_STYLE: {
    label: 'Effectif trop faible pour un pourcentage fiable',
    labelEn: 'Too few CHWs for a reliable percentage',
    note: 'Moins de 5 ASC au total (actifs + inactifs)',
    noteEn: 'Fewer than 5 CHWs total (active + inactive)',
  },

  // --- SÉRIE 1 : Habitants par ASCp (RATIO_ASCP, 4 classes fixes) ---
  RATIO_ASCP_CLASSES: [
    {
      id: 'conforme',
      min: 0,
      max: 1000,
      label: '≤ 1 000 hab./ASCp',
      labelEn: '≤ 1,000 pop./CHWp',
      color: '#16a34a',
    },
    {
      id: 'intermediaire',
      min: 1000,
      max: 2500,
      label: '1 001 – 2 500 hab./ASCp',
      labelEn: '1,001–2,500 pop./CHWp',
      color: '#f59e0b',
    },
    {
      id: 'sous_couvert',
      min: 2500,
      max: Infinity,
      label: '> 2 500 hab./ASCp',
      labelEn: '> 2,500 pop./CHWp',
      color: '#dc2626',
    },
    {
      id: 'aucun_ascp',
      min: -1,
      max: -1,
      label: 'Aucun ASCp actif',
      labelEn: 'No active CHWp',
      color: '#7f1d1d',
    },
  ] as FixedClassDef[],

  // --- SÉRIE R2 : Part d'aires bien couvertes (critère milieu-sensible, niveaux agrégés) ---
  AIRES_COUVERTES_CLASSES: [
    { id: 'r2_zero',    min: 0,    max: 0,   label: '0 % — Aucune aire bien couverte',   labelEn: '0% — No well-covered area',    color: '#dc2626' },
    { id: 'r2_lt25',   min: 0.01, max: 25,  label: '< 25 % des aires bien couvertes',   labelEn: '< 25% of areas well-covered',  color: '#f97316' },
    { id: 'r2_25_50',  min: 25,   max: 50,  label: '25–50 % des aires bien couvertes',  labelEn: '25–50% of areas well-covered', color: '#eab308' },
    { id: 'r2_50_75',  min: 50,   max: 75,  label: '50–75 % des aires bien couvertes',  labelEn: '50–75% of areas well-covered', color: '#22c55e' },
    { id: 'r2_ge75',   min: 75,   max: 101, label: '≥ 75 % des aires bien couvertes',   labelEn: '≥ 75% of areas well-covered',  color: '#16a34a' },
  ] as FixedClassDef[],

  // --- SÉRIE 2b (niveaux agrégés) : Taux de couverture normative (TAUX_COUVERTURE, 0-1) ---
  TAUX_CVG_CLASSES: [
    {
      id: 't0',
      min: 0,
      max: 0,
      label: '0 % — Aucune aire conforme',
      labelEn: '0% — No compliant area',
      color: '#7f1d1d',
    },
    {
      id: 't25',
      min: 0.0001,
      max: 0.25,
      label: '< 25 %',
      labelEn: '< 25%',
      color: '#dc2626',
    },
    {
      id: 't50',
      min: 0.25,
      max: 0.5,
      label: '25 à 50 %',
      labelEn: '25–50%',
      color: '#f59e0b',
    },
    {
      id: 't75',
      min: 0.5,
      max: 0.75,
      label: '50 à 75 %',
      labelEn: '50–75%',
      color: '#fbbf24',
    },
    {
      id: 't100',
      min: 0.75,
      max: 1.01,
      label: '75 % et plus',
      labelEn: '75% and over',
      color: '#16a34a',
    },
  ] as FixedClassDef[],

  // --- SÉRIE 3 : Accessibilité géographique (popCoveredPercent, 5 classes fixes) ---
  POP_COVERED_CLASSES: [
    {
      id: 'c1',
      min: 0,
      max: 50,
      label: '< 50 %',
      labelEn: '< 50%',
      color: '#7f1d1d',
    },
    {
      id: 'c2',
      min: 50,
      max: 65,
      label: '50 à < 65 %',
      labelEn: '50 to < 65%',
      color: '#dc2626',
    },
    {
      id: 'c3',
      min: 65,
      max: 80,
      label: '65 à < 80 %',
      labelEn: '65 to < 80%',
      color: '#f59e0b',
    },
    {
      id: 'c4',
      min: 80,
      max: 90,
      label: '80 à < 90 % (cible nationale)',
      labelEn: '80 to < 90% (national target)',
      color: '#4ade80',
    },
    {
      id: 'c5',
      min: 90,
      max: 100.1,
      label: '90 % et plus',
      labelEn: '90% and over',
      color: '#16a34a',
    },
  ] as FixedClassDef[],

  // --- VUE PRIORISATION : 4 niveaux de priorité (niveau aires de santé seulement) ---
  PRIORITY_LEVELS: [
    {
      id: 'p1',
      label: 'Priorité 1 : acc. < 80 % & aucun ASCp',
      labelEn: 'Priority 1: acc. < 80% & no CHWp',
      color: '#7f1d1d',
      description: 'Accessibilité géographique < 80 % ET aucun ASCp actif',
      descriptionEn: 'Geographic accessibility < 80% AND no active CHWp',
    },
    {
      id: 'p2',
      label: 'Priorité 2 : acc. < 80 % & sous-couvert',
      labelEn: 'Priority 2: acc. < 80% & under-covered',
      color: '#dc2626',
      description: 'Accessibilité géographique < 80 % ET aire sous-couverte',
      descriptionEn: 'Geographic accessibility < 80% AND under-covered area',
    },
    {
      id: 'p3',
      label: 'Priorité 3 : acc. ≥ 80 % & aucun ASCp',
      labelEn: 'Priority 3: acc. ≥ 80% & no CHWp',
      color: '#f97316',
      description: 'Accessibilité géographique ≥ 80 % ET aucun ASCp actif',
      descriptionEn: 'Geographic accessibility ≥ 80% AND no active CHWp',
    },
    {
      id: 'p4',
      label: 'Priorité 4 : acc. ≥ 80 % & sous-couvert',
      labelEn: 'Priority 4: acc. ≥ 80% & under-covered',
      color: '#fbbf24',
      description: 'Accessibilité géographique ≥ 80 % ET aire sous-couverte',
      descriptionEn: 'Geographic accessibility ≥ 80% AND under-covered area',
    },
    {
      id: 'conforme',
      label: 'Aire conforme',
      labelEn: 'Compliant area',
      color: '#16a34a',
      description: 'Couverture normative atteinte',
      descriptionEn: 'Normative coverage met',
    },
  ] as PriorityLevelDef[],

  // Mentions et sources cartographiques
  SOURCES: {
    MAP_SOURCE: 'Population : WorldPop 2026. Effectifs ASC : registre LMASC, MINSANTE.',
    MAP_SOURCE_EN: 'Population: WorldPop 2026. CHW workforce: LMASC registry, MINSANTE.',
    NORMATIVE_NOTE: 'Norme nationale : 1 ASCp pour 1 000 habitants en milieu rural, 1 pour 2 500 en milieu urbain.',
    NORMATIVE_NOTE_EN: 'National standard: 1 CHWp per 1,000 inhabitants (rural), 1 per 2,500 (urban).',
    RATIO_TOT_NOTE: "Pas de norme officielle pour l'ensemble des catégories ; classes relatives.",
    RATIO_TOT_NOTE_EN: 'No official standard for all categories combined; relative classes.',
    ACCESS_NOTE: "Accessibilité calculée par AccessMod (temps de trajet ≤ 60 min). La cible nationale est de 80 %.",
    ACCESS_NOTE_EN: "Accessibility computed by AccessMod (travel time ≤ 60 min). The national target is 80%.",
    INACTIVE_TITLE: 'ASC inactifs à remplacer',
    INACTIVE_TITLE_EN: 'Inactive CHWs to replace',
    POP_ISOLATED_NOTE: 'Population résidant à plus d\'une heure de marche d\'une FOSA fonctionnelle. Veuillez filtrer pour une meilleure lisibilité.',
    POP_ISOLATED_NOTE_EN: 'Population living more than one hour\'s walk from a functional health facility. Please filter for better readability.',
  },

  // Liste ordonnée canonique des 10 régions du Cameroun
  REGIONS_LIST: [
    'Adamaoua',
    'Centre',
    'Est',
    'Extrême-Nord',
    'Littoral',
    'Nord',
    'Nord-Ouest',
    'Ouest',
    'Sud',
    'Sud-Ouest',
  ],
};

/**
 * Conversion tolérante vers nombre — gère les champs string-numériques
 * présents dans la couche arrondissements (EFF_*, RATIO_*, NB_*).
 */
export function safeNumber(v: any): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return isNaN(v) ? null : v;
  if (typeof v === 'string') {
    const n = parseFloat(v);
    return isNaN(n) ? null : n;
  }
  return null;
}

/**
 * Normalisation canonique des noms de régions (gère le bilinguisme EN/FR et les accents)
 */
export const REGION_CANONICAL_MAP: Record<string, string> = {
  'adamaoua': 'Adamaoua',
  'centre': 'Centre',
  'est': 'Est',
  'extreme nord': 'Extrême-Nord',
  'extreme-nord': 'Extrême-Nord',
  'extrême nord': 'Extrême-Nord',
  'extrême-nord': 'Extrême-Nord',
  'littoral': 'Littoral',
  'nord': 'Nord',
  'north west': 'Nord-Ouest',
  'north-west': 'Nord-Ouest',
  'nord ouest': 'Nord-Ouest',
  'nord-ouest': 'Nord-Ouest',
  'ouest': 'Ouest',
  'south west': 'Sud-Ouest',
  'south-west': 'Sud-Ouest',
  'sud ouest': 'Sud-Ouest',
  'sud-ouest': 'Sud-Ouest',
  'sud': 'Sud',
};

export function getCanonicalRegionName(raw: string | undefined | null): string {
  if (!raw) return '';
  const clean = raw.trim().toLowerCase();
  return REGION_CANONICAL_MAP[clean] || raw.trim();
}

export function normalizeString(str: string | undefined | null): string {
  if (!str) return '';
  return str
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Extraction sécurisée de la population selon la règle :
 * - popTotal sur les aires de santé
 * - POP_TOT sur les niveaux district, dépt, région
 * - popTotal (fallback) sur les arrondissements (POP_TOT absent)
 */
export function getPopulationForLevel(level: SubdivisionLevel, properties: any): number | null {
  if (!properties) return null;
  if (level === 'aires_sante') {
    return safeNumber(properties[COVERAGE_CONFIG.FIELDS.POP_TOTAL_AIRES]);
  } else if (level === 'arrondissements') {
    // arrondissements n'ont pas POP_TOT — utilise popTotal (emprise admin)
    return safeNumber(properties.popTotal);
  } else {
    const val = safeNumber(properties[COVERAGE_CONFIG.FIELDS.POP_TOT_UPPER]);
    return val !== null ? val : safeNumber(properties.popTotal);
  }
}

/**
 * Extraction tolérante du % de population accessible.
 * - aires_sante : champ 'popCoveredPercent' (sans suffixe _60)
 * - autres niveaux : champ 'popCoveredPercent_60'
 * Essaie l'autre champ en fallback.
 */
export function getCoveredPercentForLevel(level: SubdivisionLevel, properties: any): number | null {
  if (!properties) return null;
  const primary = level === 'aires_sante'
    ? COVERAGE_CONFIG.FIELDS.POP_COVERED_PCT_AIRES
    : COVERAGE_CONFIG.FIELDS.POP_COVERED_PCT_UPPER;
  const fallback = level === 'aires_sante'
    ? COVERAGE_CONFIG.FIELDS.POP_COVERED_PCT_UPPER
    : COVERAGE_CONFIG.FIELDS.POP_COVERED_PCT_AIRES;

  const v = safeNumber(properties[primary]);
  if (v !== null) return v;
  return safeNumber(properties[fallback]);
}

/**
 * Calcul dérivé de la population isolée en effectif absolu :
 * popTotal × popUncoveredPercent / 100
 * Autorisé par la spécification (Étape 4).
 */
export function getPopIsolatedForLevel(properties: any): number | null {
  if (!properties) return null;
  const pop = safeNumber(properties.popTotal);
  const pct = safeNumber(properties.popUncoveredPercent);
  if (pop === null || pct === null) return null;
  return Math.round(pop * pct / 100);
}

/**
 * Détermine le niveau de priorité d'une aire de santé selon le croisement
 * accessibilité × couverture normative (niveau aires_sante seulement).
 * Retourne null si l'aire est conforme ou sans données.
 */
export function getPriorityLevelForFeature(properties: any): string | null {
  if (!properties) return null;
  const pct = safeNumber(properties.popCoveredPercent);
  const classe = properties.CLASSE_CVG;
  if (pct === null || !classe || classe === 'donnee_manquante') return null;

  const isLowAccess = pct < 80;
  const isNoASCp = classe === 'aucun_ascp_actif';
  const isUnder = classe === 'sous_couverte';
  const isCompliant = classe === 'couverte';

  if (isCompliant) return 'conforme';
  if (isLowAccess && isNoASCp) return 'p1';
  if (isLowAccess && isUnder) return 'p2';
  if (!isLowAccess && isNoASCp) return 'p3';
  if (!isLowAccess && isUnder) return 'p4';
  return null;
}

/**
 * Extraction rigoureuse du nom officiel de l'entité selon le niveau.
 */
export function getFeatureNameForLevel(level: SubdivisionLevel, properties: any): string {
  if (!properties) return '';
  const officialField = COVERAGE_CONFIG.NAME_FIELDS[level];
  if (officialField && properties[officialField]) {
    return String(properties[officialField]).trim();
  }
  return properties.Nom_AS || properties.District_S || properties.NAME_3 || properties.NAME_2 || properties.NAME_1 || properties.name || 'Zone';
}

export interface TerritorialFilter {
  type: 'dept' | 'district';
  name: string;
  region?: string;
  dept?: string;
}

/**
 * Vérifie si une entité GeoJSON correspond aux filtres territoriaux actifs.
 */
export function isFeatureInTerritorialFilter(
  feature: any,
  selectedRegion: string | null,
  selectedSubdivision: TerritorialFilter | null,
  level: SubdivisionLevel
): boolean {
  const p = feature.properties || {};

  if (selectedSubdivision) {
    const targetNorm = normalizeString(selectedSubdivision.name);

    if (selectedSubdivision.type === 'district') {
      if (level === 'aires_sante') {
        return normalizeString(p.District_S || p.district) === targetNorm;
      }
      if (level === 'districts_sante') {
        return normalizeString(p.District_S || p.name) === targetNorm;
      }
      if (level === 'departements' || level === 'arrondissements') {
        const targetDept = selectedSubdivision.dept ? normalizeString(selectedSubdivision.dept) : '';
        if (targetDept) {
          return normalizeString(p.NAME_2 || p.dept || p.name) === targetDept;
        }
        return true;
      }
      if (level === 'regions') {
        if (selectedSubdivision.region) {
          return getCanonicalRegionName(p.NAME_1 || p.name) === getCanonicalRegionName(selectedSubdivision.region);
        }
        return true;
      }
    } else if (selectedSubdivision.type === 'dept') {
      if (level === 'departements') {
        return normalizeString(p.NAME_2 || p.name) === targetNorm;
      }
      if (level === 'arrondissements') {
        return normalizeString(p.NAME_2 || p.dept) === targetNorm;
      }
      if (level === 'districts_sante' || level === 'aires_sante') {
        return normalizeString(p.Nom_Dept || p.dept || p.NAME_2) === targetNorm;
      }
      if (level === 'regions') {
        if (selectedSubdivision.region) {
          return getCanonicalRegionName(p.NAME_1 || p.name) === getCanonicalRegionName(selectedSubdivision.region);
        }
        return true;
      }
    }
  }

  if (selectedRegion) {
    const canSelectedReg = getCanonicalRegionName(selectedRegion);
    const reg = getCanonicalRegionName(
      level === 'regions' ? (p.name || p.NAME_1) : (p.region || p.Nom_Region || p.NAME_1)
    );
    return reg === canSelectedReg;
  }

  return true;
}

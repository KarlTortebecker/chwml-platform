export type Language = 'fr' | 'en';

export type ActiveModule =
  | 'ciblage-asc'     // Ciblage du besoin en ASC (population couverte FOSA < 5 km)
  | 'couverture-asc'; // Couverture en ASC (Cartes thématiques, effectifs & ratios)

export type CoverageMapType =
  | 'map-1'    // Effectifs d'ASC actifs (symboles proportionnels)
  | 'map-2a'   // Couverture normative en ASCp (CLASSE_CVG aux aires, TAUX_COUVERTURE aux niveaux agrégés)
  | 'map-2b'   // Couverture toutes catégories (choroplèthe, RATIO_TOT, quantiles)
  | 'map-3a'   // Effectif d'ASC inactifs (symboles proportionnels, EFF_TOT_I)
  | 'map-3b'   // Part d'ASC inactifs (choroplèthe, PCT_INACT)
  | 'map-r1'   // Série 1 : habitants par ASCp (RATIO_ASCP, 4 classes fixes)
  | 'map-r2'   // Série 1b : part d'aires bien couvertes par niveau agrégé (5 classes)
  | 'map-s3'   // Série 3 : accessibilité géographique (popCoveredPercent, 5 classes fixes)
  | 'map-s4'   // Vue 4 : population isolée en effectif absolu (district + arrond)
  | 'map-prio'; // Priorisation : croisement accessibilité × couverture (aires de santé)

export type SubdivisionLevel = 
  | 'regions' 
  | 'departements' 
  | 'arrondissements' 
  | 'districts_sante' 
  | 'aires_sante';

export type BasemapType = 'osm' | 'hot' | 'satellite';

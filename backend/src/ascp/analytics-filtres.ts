import { SelectQueryBuilder } from 'typeorm';
import { PerimetreGeo, appliquerPerimetre } from './perimetre-geo';
import { QueryAnalyticsDto } from './dto/query-analytics.dto';

/** Colonne dénormalisée (voir Adresse) derrière chaque niveau géographique exposé au frontend. */
export const COLONNE_GEO: Record<string, string> = {
  region: 'adresse_region',
  departement: 'adresse_departement',
  district: 'adresse_district',
  arrondissement: 'adresse_arrondissement',
  commune: 'adresse_commune',
  aireSante: 'adresse_aire_sante',
};

const NIVEAUX_FILTRABLES = [
  'region',
  'departement',
  'district',
  'arrondissement',
  'commune',
  'aireSante',
] as const;

/** Applique le périmètre de l'utilisateur et les filtres géo exacts (§ "Filtres" de la spec) sur un alias d'Ascp. */
export function appliquerFiltresGeo(
  qb: SelectQueryBuilder<any>,
  query: QueryAnalyticsDto,
  perimetre: PerimetreGeo,
  alias = 'a',
): void {
  appliquerPerimetre(qb, perimetre);
  NIVEAUX_FILTRABLES.forEach((niveau) => {
    const valeur = query[niveau];
    if (valeur)
      qb.andWhere(`${alias}.${COLONNE_GEO[niveau]} = :${niveau}`, {
        [niveau]: valeur,
      });
  });
}

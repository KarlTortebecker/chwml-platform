import { Brackets, SelectQueryBuilder } from 'typeorm';
import { TypeLocalite } from '../geographie/entities/localite.entity';
import { COLONNES_GEO, NiveauGeo } from './ascp-liste.query';
import { Ascp } from './entities/ascp.entity';

/**
 * Périmètre géographique de lecture d'un utilisateur (§10 : un point focal
 * régional ne voit que sa région, une équipe cadre de district que son
 * district). `null` = périmètre national ; un tableau vide = aucun accès.
 *
 * Les fiches portent les libellés des niveaux (Adresse.region, .departement…),
 * pas des identifiants : le périmètre est donc exprimé en (niveau, nom).
 */
export type PerimetreGeo = { niveau: NiveauGeo; nom: string }[] | null;

const NIVEAU_PAR_TYPE: Partial<Record<TypeLocalite, NiveauGeo>> = {
  [TypeLocalite.REGION]: 'region',
  [TypeLocalite.DEPARTEMENT]: 'departement',
  [TypeLocalite.DISTRICT]: 'district',
  [TypeLocalite.ARRONDISSEMENT]: 'arrondissement',
  [TypeLocalite.AIRE_DE_SANTE]: 'aireSante',
};

/** Niveau de fiche correspondant à un type de localité ; `undefined` pour un quartier (texte libre sur la fiche). */
export const niveauDeLocalite = (type: TypeLocalite): NiveauGeo | undefined =>
  NIVEAU_PAR_TYPE[type];

export function appliquerPerimetre(
  qb: SelectQueryBuilder<Ascp>,
  perimetre: PerimetreGeo,
): void {
  if (perimetre === null) return;
  if (perimetre.length === 0) {
    qb.andWhere('1 = 0');
    return;
  }
  qb.andWhere(
    new Brackets((b) => {
      perimetre.forEach((p, i) => {
        b.orWhere(`${COLONNES_GEO[p.niveau]} = :perimetre_${i}`, {
          [`perimetre_${i}`]: p.nom,
        });
      });
    }),
  );
}

export function ficheDansPerimetre(
  adresse: Partial<Record<NiveauGeo, string | null>> | null | undefined,
  perimetre: PerimetreGeo,
): boolean {
  if (perimetre === null) return true;
  return perimetre.some((p) => adresse?.[p.niveau] === p.nom);
}

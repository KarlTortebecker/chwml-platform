import type { FicheLocale } from './db';
import type { EtatListe, FiltresAscp, NiveauTri } from '../utils/filtresAscp';
import { statutDe } from '../utils/validationAscp';

/**
 * Filtrage et tri de la copie locale, avec les mêmes règles que
 * `GET /ascp` (backend/src/ascp/ascp-liste.query.ts) : ET entre critères, OU
 * entre les valeurs d'un critère, valeurs absentes en fin de liste.
 *
 * Une différence assumée : le tri texte utilise l'ordre de la langue du
 * navigateur (`localeCompare`), pas la collation PostgreSQL du serveur.
 */

type Rec = Record<string, unknown>;

const enfant = (f: FicheLocale, cle: string): Rec => (f[cle] as Rec | undefined) ?? {};
const chaine = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Âge en années révolues ; null si la date de naissance est absente ou masquée. */
export function ageDe(f: FicheLocale, maintenant = new Date()): number | null {
  const d = f.dateNaissance;
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(d)) return null;
  const n = new Date(d.slice(0, 10) + 'T00:00:00');
  let age = maintenant.getFullYear() - n.getFullYear();
  const avantAnniversaire =
    maintenant.getMonth() < n.getMonth() ||
    (maintenant.getMonth() === n.getMonth() && maintenant.getDate() < n.getDate());
  if (avantAnniversaire) age -= 1;
  return age;
}

const parmi = (valeurs: string[] | undefined, v: unknown) =>
  !valeurs?.length || (typeof v === 'string' && valeurs.includes(v));

export function correspond(f: FicheLocale, filtres: FiltresAscp, maintenant = new Date()): boolean {
  if (f.fusionneVersId) return false;

  if (filtres.search) {
    const terme = filtres.search.toLowerCase();
    const trouve = [f.nomComplet, f.prenom, f.codeAscp].some((v) => chaine(v).toLowerCase().includes(terme));
    if (!trouve) return false;
  }

  const adresse = enfant(f, 'adresse');
  const bg = enfant(f, 'backgroundProfessionnel');

  if (!parmi(filtres.statut, f.statutFonctionnel)) return false;
  if (!parmi(filtres.statutValidation, statutDe(f))) return false;
  if (!parmi(filtres.sexe, f.sexe)) return false;
  if (!parmi(filtres.statutMatrimonial, f.statutMatrimonial)) return false;
  if (!parmi(filtres.conditionPhysique, f.conditionPhysique)) return false;
  if (!parmi(filtres.niveauScolaire, bg.niveauScolaire)) return false;
  if (!parmi(filtres.region, adresse.region)) return false;
  if (!parmi(filtres.departement, adresse.departement)) return false;
  if (!parmi(filtres.district, adresse.district)) return false;
  if (!parmi(filtres.arrondissement, adresse.arrondissement)) return false;
  if (!parmi(filtres.commune, adresse.commune)) return false;
  if (!parmi(filtres.aireSante, adresse.aireSante)) return false;

  if (filtres.ageMin != null || filtres.ageMax != null) {
    const age = ageDe(f, maintenant);
    if (age == null) return false;
    if (filtres.ageMin != null && age < filtres.ageMin) return false;
    if (filtres.ageMax != null && age > filtres.ageMax) return false;
  }

  if (filtres.categorie?.length) {
    const types = ((f.categories as Rec[] | undefined) ?? []).map((c) => c.type);
    if (!filtres.categorie.some((c) => types.includes(c))) return false;
  }

  const contrats = (f.contrats as Rec[] | undefined) ?? [];
  const contractualise = contrats.some((c) => c.contractualise === true);
  if (filtres.contractualise === true && !contractualise) return false;
  if (filtres.contractualise === false && contractualise) return false;
  if (filtres.typeContrat?.length) {
    const ok = contrats.some((c) => c.contractualise === true && filtres.typeContrat!.includes(chaine(c.typeContrat)));
    if (!ok) return false;
  }

  if (filtres.besoinRenforcement != null && f.besoinRenforcement !== filtres.besoinRenforcement) return false;
  if (filtres.valide != null && f.valide !== filtres.valide) return false;

  if (filtres.createdFrom || filtres.createdTo) {
    const cree = typeof f.createdAt === 'string' ? f.createdAt.slice(0, 10) : null;
    if (!cree) return false;
    if (filtres.createdFrom && cree < filtres.createdFrom) return false;
    if (filtres.createdTo && cree > filtres.createdTo) return false;
  }
  return true;
}

/** Valeur de tri d'un critère ; `inverse` : l'âge croît quand la date de naissance décroît. */
function cleTri(f: FicheLocale, cle: string): string | number | null {
  const adresse = enfant(f, 'adresse');
  switch (cle) {
    case 'nomComplet': return chaine(f.nomComplet) || null;
    case 'codeAscp': return chaine(f.codeAscp) || null;
    case 'region': return chaine(adresse.region) || null;
    case 'departement': return chaine(adresse.departement) || null;
    case 'district': return chaine(adresse.district) || null;
    case 'arrondissement': return chaine(adresse.arrondissement) || null;
    case 'aireSante': return chaine(adresse.aireSante) || null;
    case 'quartier': return chaine(adresse.quartierDomicile) || null;
    case 'dateNaissance': return chaine(f.dateNaissance).slice(0, 10) || null;
    case 'age': { const a = ageDe(f); return a == null ? null : a; }
    case 'sexe': return chaine(f.sexe) || null;
    case 'statut': return chaine(f.statutFonctionnel) || null;
    case 'niveauScolaire': return chaine(enfant(f, 'backgroundProfessionnel').niveauScolaire) || null;
    case 'createdAt': return chaine(f.createdAt) || null;
    default: return null;
  }
}

const comparer = (a: string | number, b: string | number): number =>
  typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b), 'fr');

export function trier(fiches: FicheLocale[], tri: NiveauTri[]): FicheLocale[] {
  const niveaux: NiveauTri[] = tri.length ? tri : [{ cle: 'createdAt', ordre: 'DESC' }];
  return [...fiches].sort((x, y) => {
    for (const { cle, ordre } of niveaux) {
      const a = cleTri(x, cle);
      const b = cleTri(y, cle);
      // Valeurs absentes en fin de liste quel que soit le sens.
      if (a == null && b == null) continue;
      if (a == null) return 1;
      if (b == null) return -1;
      const c = comparer(a, b);
      if (c !== 0) return ordre === 'ASC' ? c : -c;
    }
    return x.id.localeCompare(y.id);
  });
}

export interface PageLocale {
  data: FicheLocale[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export function interroger(
  fiches: FicheLocale[],
  etat: EtatListe,
  page: number,
  limit: number,
  maintenant = new Date(),
): PageLocale {
  const retenues = trier(
    fiches.filter((f) => correspond(f, etat.filtres, maintenant)),
    etat.tri,
  );
  const debut = (page - 1) * limit;
  return {
    data: retenues.slice(debut, debut + limit),
    total: retenues.length,
    page,
    limit,
    pages: Math.ceil(retenues.length / limit),
  };
}

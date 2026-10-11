import { TypeLocalite } from '../../geographie/entities/localite.entity';
import { normaliser } from './import-ascp.format';
import type { FicheImportee } from './import-ascp.format';

/**
 * Rapprochement des noms de lieux d'un fichier avec le référentiel géographique.
 * Pur : l'index est construit par le service à partir des localités en base.
 *
 * Règles : la région est obligatoire (périmètres, statistiques) ; district et
 * aire de santé, quand l'un manque, se déduisent de l'autre ; ce qui n'est pas
 * reconnu plus bas dans la pyramide est conservé tel quel avec un
 * avertissement — on ne rejette pas un agent pour une orthographe.
 */

export interface Noeud {
  id: string;
  nom: string;
  type: TypeLocalite;
  parentId: string | null;
}

/** Appellations anglaises des régions, courantes dans les fichiers anglophones. */
const ALIAS = new Map<string, string>([
  ['north west', 'nord ouest'],
  ['south west', 'sud ouest'],
  ['north', 'nord'],
  ['south', 'sud'],
  ['east', 'est'],
  ['west', 'ouest'],
  ['far north', 'extreme nord'],
  ['adamawa', 'adamaoua'],
]);

const cle = (nom: string) => {
  const n = normaliser(nom);
  return ALIAS.get(n) ?? n;
};

export interface AdresseResolue {
  region?: string;
  departement?: string;
  district?: string;
  arrondissement?: string;
  commune?: string;
  aireSante?: string;
  quartierDomicile?: string;
}

export interface Resolution {
  adresse: AdresseResolue;
  erreurs: string[];
  avertissements: string[];
}

export class IndexGeo {
  private readonly parId = new Map<string, Noeud>();
  private readonly parTypeEtNom = new Map<string, Noeud[]>();

  constructor(noeuds: Noeud[]) {
    for (const n of noeuds) {
      this.parId.set(n.id, n);
      const k = `${n.type}|${cle(n.nom)}`;
      const liste = this.parTypeEtNom.get(k);
      if (liste) liste.push(n);
      else this.parTypeEtNom.set(k, [n]);
    }
  }

  private candidats(type: TypeLocalite, nom: string): Noeud[] {
    return this.parTypeEtNom.get(`${type}|${cle(nom)}`) ?? [];
  }

  /** Remonte la hiérarchie jusqu'au nœud d'un type donné. */
  private ancetre(noeud: Noeud, type: TypeLocalite): Noeud | null {
    let courant: Noeud | undefined = noeud;
    while (courant) {
      if (courant.type === type) return courant;
      courant = courant.parentId ? this.parId.get(courant.parentId) : undefined;
    }
    return null;
  }

  private sous(noeud: Noeud | null, candidats: Noeud[]) {
    if (!noeud) return candidats;
    return candidats.filter(
      (c) => this.ancetre(c, noeud.type)?.id === noeud.id,
    );
  }

  resoudre(geo: FicheImportee['geo']): Resolution {
    const erreurs: string[] = [];
    const avertissements: string[] = [];
    const adresse: AdresseResolue = {};
    if (geo.quartier) adresse.quartierDomicile = geo.quartier;

    let region: Noeud | null = null;
    let district: Noeud | null = null;
    let departement: Noeud | null = null;

    if (geo.region) {
      const c = this.candidats(TypeLocalite.REGION, geo.region);
      if (c.length === 1) region = c[0];
      else erreurs.push(`Région non reconnue : « ${geo.region} »`);
    }

    if (geo.district) {
      const trouves = this.sous(
        region,
        this.candidats(TypeLocalite.DISTRICT, geo.district),
      );
      if (trouves.length === 1) {
        district = trouves[0];
        region ??= this.ancetre(district, TypeLocalite.REGION);
      } else {
        avertissements.push(
          trouves.length
            ? `District ambigu : « ${geo.district} »`
            : `District non reconnu${region ? ` dans ${region.nom}` : ''} : « ${geo.district} »`,
        );
        adresse.district = geo.district;
      }
    }

    if (geo.aireSante) {
      let trouves = this.candidats(TypeLocalite.AIRE_DE_SANTE, geo.aireSante);
      trouves = this.sous(district ?? region, trouves);
      if (trouves.length === 1) {
        adresse.aireSante = trouves[0].nom;
        // District et région se déduisent de l'aire quand ils manquent.
        if (!district)
          district = this.ancetre(trouves[0], TypeLocalite.DISTRICT);
        region ??= this.ancetre(trouves[0], TypeLocalite.REGION);
      } else {
        avertissements.push(
          trouves.length
            ? `Aire de santé ambiguë : « ${geo.aireSante} »`
            : `Aire de santé non reconnue${district ? ` dans le district ${district.nom}` : ''} : « ${geo.aireSante} »`,
        );
        adresse.aireSante = geo.aireSante;
      }
    }

    if (geo.departement) {
      const trouves = this.sous(
        region,
        this.candidats(TypeLocalite.DEPARTEMENT, geo.departement),
      );
      if (trouves.length === 1) {
        departement = trouves[0];
        adresse.departement = departement.nom;
      } else {
        avertissements.push(`Département non reconnu : « ${geo.departement} »`);
        adresse.departement = geo.departement;
      }
    }

    if (geo.arrondissement) {
      const trouves = this.sous(
        departement ?? region,
        this.candidats(TypeLocalite.ARRONDISSEMENT, geo.arrondissement),
      );
      if (trouves.length === 1) adresse.arrondissement = trouves[0].nom;
      else {
        avertissements.push(
          `Arrondissement non reconnu : « ${geo.arrondissement} »`,
        );
        adresse.arrondissement = geo.arrondissement;
      }
    }

    if (geo.commune) {
      // Une commune se rattache à un arrondissement ou, à défaut, à un département : on la cherche
      // sous la région, qui les domine tous.
      const trouvees = this.sous(
        region,
        this.candidats(TypeLocalite.COMMUNE, geo.commune),
      );
      if (trouvees.length === 1) adresse.commune = trouvees[0].nom;
      else {
        avertissements.push(
          trouvees.length
            ? `Commune ambiguë : « ${geo.commune} »`
            : `Commune non reconnue : « ${geo.commune} »`,
        );
        adresse.commune = geo.commune;
      }
    }

    if (district) adresse.district = district.nom;
    if (region) adresse.region = region.nom;
    else if (!erreurs.length) erreurs.push('Région absente');
    return { adresse, erreurs, avertissements };
  }
}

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
  /** Aires de santé : commune de l'aire (liste de la DOSTS), reprise quand le fichier n'en porte pas. */
  commune?: string | null;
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
  // Départements écrits autrement dans la base de la DOSTS (v3).
  ['kadei', 'kadey'],
  ['kupe manenguba', 'koupe manengouba'],
  ['nyong et so', 'nyong et so o'],
]);

const cle = (nom: string) => {
  const n = normaliser(nom);
  return ALIAS.get(n) ?? n;
};

/** Variantes d'écriture relevées dans la base de la DOSTS (district → nom du référentiel). */
const ALIAS_DISTRICTS = new Map<string, string>([
  ['makary', 'makari'],
  ['eyumodjock', 'eyumojock'],
]);

/**
 * Aires écrites autrement dans la base de la DOSTS, que ni la distance d'édition ni la clé souple ne
 * rapprochent (clé du district | clé de l'aire du fichier → clé de l'aire du référentiel). Relevées avec la
 * DOSTS d'après la note de service, à confirmer par elle.
 */
const ALIAS_AIRES = new Map<string, string>([
  ['yoko|ndjole2', 'djole'],
  ['ayos|ndele', 'ndelle'],
  ['mokolo|zamaypublique', 'zamaypublic'],
  ['bogo|guinadjifounangueo', 'guinadji'],
  ['tombel|nyasoso', 'nyassosso'],
  ['maroua1|domayokaigama', 'domayokaigama1'],
]);

const ROMAINS: Record<string, string> = {
  i: '1',
  ii: '2',
  iii: '3',
  iv: '4',
  v: '5',
  vi: '6',
  vii: '7',
  viii: '8',
};

/**
 * Seconde chance pour un nom que la clé exacte ne retrouve pas : sans le
 * préfixe de l'outil de collecte (« District Mokolo », « AS Minawao »), sans la
 * précision entre parenthèses (« Mokolo 1 (Mokolo) »), chiffres romains en
 * chiffres (« Garoua I »), et sans espaces (« Sa'a » / « Saa »).
 */
function cleSouple(type: TypeLocalite, nom: string): string {
  let n = normaliser(nom.replace(/\([^)]*\)/g, ' '));
  if (type === TypeLocalite.DISTRICT)
    n = n.replace(/^(district de sante|district|ds)\s+/, '');
  if (type === TypeLocalite.AIRE_DE_SANTE)
    n = n.replace(/^(aire de sante|aire|as)\s+/, '');
  n = n.replace(/\b(i{1,3}|iv|vi{0,3})$/, (r) => ROMAINS[r] ?? r);
  n = ALIAS_DISTRICTS.get(n) ?? n;
  return n.replace(/ /g, '');
}

/** Distance d'édition (Levenshtein), bornée : au-delà de `max`, renvoie `max + 1`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let precedente = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const courante = [i];
    let minimum = i;
    for (let j = 1; j <= b.length; j++) {
      courante[j] = Math.min(
        precedente[j] + 1,
        courante[j - 1] + 1,
        precedente[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      minimum = Math.min(minimum, courante[j]);
    }
    if (minimum > max) return max + 1;
    precedente = courante;
  }
  return precedente[b.length];
}

const chiffres = (cle: string) => cle.replace(/\D/g, '');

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
  private readonly parTypeEtCleSouple = new Map<string, Noeud[]>();

  constructor(noeuds: Noeud[]) {
    const ajouter = (index: Map<string, Noeud[]>, k: string, n: Noeud) => {
      const liste = index.get(k);
      if (liste) liste.push(n);
      else index.set(k, [n]);
    };
    for (const n of noeuds) {
      this.parId.set(n.id, n);
      ajouter(this.parTypeEtNom, `${n.type}|${cle(n.nom)}`, n);
      ajouter(
        this.parTypeEtCleSouple,
        `${n.type}|${cleSouple(n.type, n.nom)}`,
        n,
      );
    }
  }

  private candidats(type: TypeLocalite, nom: string): Noeud[] {
    return (
      this.parTypeEtNom.get(`${type}|${cle(nom)}`) ??
      this.parTypeEtCleSouple.get(`${type}|${cleSouple(type, nom)}`) ??
      []
    );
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

  /**
   * Aire écrite autrement dans le fichier (« Gado Badzere » / « Gado Badjere »,
   * « Amchedire » / « Amchidire ») : la seule aire du même district à une ou deux
   * lettres près. Jamais entre deux numéros différents (« Pagui 2 » n'est pas
   * « Pagui ») ni pour un nom court, où deux lettres font un autre lieu.
   */
  private aireApprochee(district: Noeud, nom: string): Noeud | null {
    const cible = cleSouple(TypeLocalite.AIRE_DE_SANTE, nom);
    const alias = ALIAS_AIRES.get(
      `${cleSouple(TypeLocalite.DISTRICT, district.nom)}|${cible}`,
    );
    if (alias) {
      return (
        [...this.parId.values()].find(
          (n) =>
            n.type === TypeLocalite.AIRE_DE_SANTE &&
            n.parentId === district.id &&
            cleSouple(n.type, n.nom) === alias,
        ) ?? null
      );
    }
    if (cible.length < 6) return null;
    const max = cible.length < 10 ? 1 : 2;
    const proches = [...this.parId.values()].filter((n) => {
      if (n.type !== TypeLocalite.AIRE_DE_SANTE || n.parentId !== district.id)
        return false;
      const cle = cleSouple(n.type, n.nom);
      return (
        chiffres(cle) === chiffres(cible) && distance(cle, cible, max) <= max
      );
    });
    return proches.length === 1 ? proches[0] : null;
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
    let aire: Noeud | null = null;

    if (geo.region) {
      const c = this.candidats(TypeLocalite.REGION, geo.region);
      if (c.length === 1) region = c[0];
      else erreurs.push(`Région non reconnue : « ${geo.region} »`);
    }

    // « Region Littoral » saisi dans la colonne du district : c'est la région.
    const regionEnDistrict = /^r[eé]gion\s+(.+)$/i.exec(geo.district ?? '');
    if (regionEnDistrict && !region) {
      const c = this.candidats(TypeLocalite.REGION, regionEnDistrict[1]);
      if (c.length === 1) {
        region = c[0];
        geo = { ...geo, district: undefined };
      }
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
      const approchee =
        !trouves.length && district
          ? this.aireApprochee(district, geo.aireSante)
          : null;
      if (approchee) {
        trouves = [approchee];
        avertissements.push(
          `Aire de santé « ${geo.aireSante} » lue comme « ${approchee.nom} »`,
        );
      }
      if (!trouves.length && district) {
        // L'aire a changé de district (liste de la DOSTS) alors que le fichier suit l'ancien découpage : si son nom
        // est unique dans la région, c'est elle ; son district du référentiel remplace celui du fichier.
        const ailleurs = this.sous(
          region ?? this.ancetre(district, TypeLocalite.REGION),
          this.candidats(TypeLocalite.AIRE_DE_SANTE, geo.aireSante),
        );
        const sonDistrict =
          ailleurs.length === 1
            ? this.ancetre(ailleurs[0], TypeLocalite.DISTRICT)
            : null;
        if (sonDistrict) {
          trouves = ailleurs;
          avertissements.push(
            `Aire de santé « ${geo.aireSante} » rattachée au district ${sonDistrict.nom} du référentiel (le fichier indique ${district.nom})`,
          );
          district = sonDistrict;
        }
      }
      if (trouves.length === 1) {
        aire = trouves[0];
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
      } else if (
        region &&
        this.candidats(TypeLocalite.DEPARTEMENT, geo.departement).length
      ) {
        // Connu, mais d'une autre région que celle du district (« Vina » pour un district du Nord) :
        // une valeur fausse vaut moins que pas de valeur, elle fausserait les répartitions.
        avertissements.push(
          `Département « ${geo.departement} » absent de la région ${region.nom} : ignoré`,
        );
      } else {
        avertissements.push(`Département non reconnu : « ${geo.departement} »`);
        adresse.departement = geo.departement;
      }
    }

    if (geo.arrondissement) {
      let trouves = this.sous(
        departement ?? region,
        this.candidats(TypeLocalite.ARRONDISSEMENT, geo.arrondissement),
      );
      if (trouves.length !== 1 && region) {
        // Le département du fichier peut être faux (« Yaoundé I » classé dans la Lékié) : l'arrondissement,
        // plus précis, fait foi quand son nom est unique dans la région.
        const dansLaRegion = this.sous(
          region,
          this.candidats(TypeLocalite.ARRONDISSEMENT, geo.arrondissement),
        );
        const sonDepartement =
          dansLaRegion.length === 1
            ? this.ancetre(dansLaRegion[0], TypeLocalite.DEPARTEMENT)
            : null;
        if (sonDepartement) {
          if (geo.departement && sonDepartement.id !== departement?.id)
            avertissements.push(
              `Département « ${geo.departement} » remplacé par « ${sonDepartement.nom} » d'après l'arrondissement « ${geo.arrondissement} »`,
            );
          departement = sonDepartement;
          adresse.departement = sonDepartement.nom;
          trouves = dansLaRegion;
        }
      }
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
    } else if (aire?.commune) {
      // Pas de commune dans le fichier : celle de l'aire de santé, fournie par la DOSTS.
      adresse.commune = aire.commune;
    }

    if (district) adresse.district = district.nom;
    if (region) adresse.region = region.nom;
    else if (!erreurs.length)
      erreurs.push(
        geo.district || geo.aireSante
          ? `Région absente et impossible à déduire : ni le district (« ${geo.district ?? ''} ») ni l’aire de santé (« ${geo.aireSante ?? ''} ») ne figurent au référentiel`
          : 'Région absente',
      );
    return { adresse, erreurs, avertissements };
  }
}

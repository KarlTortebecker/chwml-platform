import { TypeLocalite } from '../geographie/entities/localite.entity';
import { ChaineMfl, NiveauMfl } from './mfl.types';

export interface LocaliteRef {
  id: string;
  nom: string;
  type: TypeLocalite;
  parentId: string | null;
}

/**
 * Nom comparable : sans accents, casse, ponctuation ni mots de structure
 * (« District de santé de », « Aire de santé de »), car la MFL et le shapefile de la
 * DOSTS n'écrivent pas les noms de la même façon.
 */
export function normaliser(nom: string | null | undefined): string {
  let t = (nom ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  t = t.replace(/\b(district|aire)( de)? sante\b/g, ' ');
  t = t.replace(/^\s*(ds|as|cs)\s+/, ' ');
  t = t.replace(/^\s*(de|du|des|d)\s+/, ' ');
  return t.replace(/\s+/g, ' ').trim();
}

export interface ResultatRapprochement {
  localiteId: string | null;
  niveau: 'AIRE_DE_SANTE' | 'DISTRICT' | null;
  /** Pourquoi la FOSA n'a pas (ou seulement partiellement) été rattachée. */
  raison:
    | 'aire-ambigue'
    | 'aire-inconnue'
    | 'district-inconnu'
    | 'district-ambigu'
    | 'chaine-incomplete'
    | null;
}

/**
 * Index de notre référentiel (districts et aires de santé du shapefile de la DOSTS,
 * régions, départements, communes) pour y retrouver la chaîne d'une FOSA de la MFL.
 * Aucune localité n'est créée ni modifiée : on rapproche, on ne réécrit pas la
 * géographie (les identifiants existants portent les périmètres des rôles).
 */
export class IndexReferentiel {
  private readonly parType = new Map<TypeLocalite, LocaliteRef[]>();
  private readonly parId = new Map<string, LocaliteRef>();

  constructor(localites: LocaliteRef[]) {
    for (const l of localites) {
      this.parId.set(l.id, l);
      const liste = this.parType.get(l.type) ?? [];
      liste.push(l);
      this.parType.set(l.type, liste);
    }
  }

  private de(type: TypeLocalite, nom: string | null): LocaliteRef[] {
    const n = normaliser(nom);
    if (!n) return [];
    return (this.parType.get(type) ?? []).filter(
      (l) => normaliser(l.nom) === n,
    );
  }

  private regionDe(l: LocaliteRef): string | null {
    let courant: LocaliteRef | undefined = l;
    for (let i = 0; courant && i < 8; i++) {
      if (courant.type === TypeLocalite.REGION) return normaliser(courant.nom);
      courant = courant.parentId ? this.parId.get(courant.parentId) : undefined;
    }
    return null;
  }

  rapprocher(
    chaine: ChaineMfl,
    chaineComplete: boolean,
  ): ResultatRapprochement {
    if (!chaine.district) {
      return { localiteId: null, niveau: null, raison: 'chaine-incomplete' };
    }
    let districts = this.de(TypeLocalite.DISTRICT, chaine.district);
    if (districts.length > 1 && chaine.region) {
      const region = normaliser(chaine.region);
      const dansRegion = districts.filter((d) => this.regionDe(d) === region);
      if (dansRegion.length) districts = dansRegion;
    }
    if (districts.length === 0) {
      return { localiteId: null, niveau: null, raison: 'district-inconnu' };
    }
    if (districts.length > 1) {
      return { localiteId: null, niveau: null, raison: 'district-ambigu' };
    }
    const district = districts[0];
    if (!chaine.aire) {
      return {
        localiteId: district.id,
        niveau: 'DISTRICT',
        raison: chaineComplete ? 'aire-inconnue' : 'chaine-incomplete',
      };
    }
    const aires = this.de(TypeLocalite.AIRE_DE_SANTE, chaine.aire).filter(
      (a) => a.parentId === district.id,
    );
    if (aires.length === 1) {
      return { localiteId: aires[0].id, niveau: 'AIRE_DE_SANTE', raison: null };
    }
    return {
      localiteId: district.id,
      niveau: 'DISTRICT',
      raison: aires.length === 0 ? 'aire-inconnue' : 'aire-ambigue',
    };
  }

  /** Un niveau de la hiérarchie MFL existe-t-il chez nous (par le nom seul) ? */
  existe(niveau: NiveauMfl, nom: string): boolean {
    const type: Record<NiveauMfl, TypeLocalite> = {
      region: TypeLocalite.REGION,
      departement: TypeLocalite.DEPARTEMENT,
      district: TypeLocalite.DISTRICT,
      commune: TypeLocalite.COMMUNE,
      aire: TypeLocalite.AIRE_DE_SANTE,
    };
    return this.de(type[niveau], nom).length > 0;
  }
}

export interface RapprochementNiveau {
  mfl: number;
  trouves: number;
  absents: string[];
}

/** Compare, niveau par niveau, la hiérarchie de la MFL à notre référentiel (sans rien écrire). */
export function rapprocherHierarchie(
  niveaux: { niveau: NiveauMfl; nom: string }[],
  index: IndexReferentiel,
  limite = 200,
): Record<NiveauMfl, RapprochementNiveau> {
  const vide = (): RapprochementNiveau => ({ mfl: 0, trouves: 0, absents: [] });
  const resultat: Record<NiveauMfl, RapprochementNiveau> = {
    region: vide(),
    departement: vide(),
    district: vide(),
    commune: vide(),
    aire: vide(),
  };
  const vus = new Set<string>();
  for (const { niveau, nom } of niveaux) {
    const cle = `${niveau}|${normaliser(nom)}`;
    if (vus.has(cle)) continue;
    vus.add(cle);
    const r = resultat[niveau];
    r.mfl++;
    if (index.existe(niveau, nom)) r.trouves++;
    else if (r.absents.length < limite) r.absents.push(nom);
  }
  return resultat;
}

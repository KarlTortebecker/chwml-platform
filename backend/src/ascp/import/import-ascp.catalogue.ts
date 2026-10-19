import { createHash } from 'crypto';
import { Catalogue, SectionsImportees, eclater } from './import-ascp.sections';

/**
 * Rapprochement des sections lues dans le fichier avec les référentiels en base
 * (modules de formation, équipements et intrants), puis mise en forme du DTO de
 * la fiche. Pur : le service fournit les référentiels.
 */
export class CatalogueSections {
  private readonly modules: Catalogue;
  private readonly ressources: Catalogue;
  private readonly idModule = new Map<string, string>();
  private readonly idRessource = new Map<string, string>();

  constructor(
    modules: { id: string; libelle: string }[],
    ressources: { id: string; nom: string }[],
  ) {
    for (const m of modules) this.idModule.set(m.libelle, m.id);
    for (const r of ressources) this.idRessource.set(r.nom, r.id);
    this.modules = new Catalogue(modules.map((m) => m.libelle));
    this.ressources = new Catalogue(ressources.map((r) => r.nom));
  }

  libelleModule(code: string): string | undefined {
    return this.modules.trouver(code);
  }

  nomRessource(code: string): string | undefined {
    return this.ressources.trouver(code);
  }

  module(code: string): string | undefined {
    const libelle = this.modules.trouver(code);
    return libelle ? this.idModule.get(libelle) : undefined;
  }

  ressource(code: string): string | undefined {
    const nom = this.ressources.trouver(code);
    return nom ? this.idRessource.get(nom) : undefined;
  }
}

export interface SectionsDto {
  /** Clés du DTO de création / mise à jour de la fiche. */
  dto: {
    backgroundProfessionnel?: Record<string, unknown>;
    parcoursFormation?: {
      anneeEnrolement?: number;
      validations: { moduleFormationId: string; anneeValidation?: number }[];
    };
    dotations?: { ressourceId: string }[];
    activites?: { type: string; libelle: string }[];
    supervision?: Record<string, unknown>;
    contrat?: Record<string, unknown>;
    difficultes?: { type: string; descriptif?: string }[];
    besoinRenforcement?: boolean;
    besoinsRenforcementModuleIds?: string[];
  };
  /** Empreinte du contenu (SHA-256) : deux imports identiques donnent la même. */
  empreinte: string;
}

/** Sérialisation stable (clés triées) pour que l'empreinte ne dépende pas de l'ordre. */
function stable(valeur: unknown): string {
  if (Array.isArray(valeur)) return `[${valeur.map(stable).join(',')}]`;
  if (valeur && typeof valeur === 'object')
    return `{${Object.keys(valeur)
      .filter((k) => (valeur as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map(
        (k) =>
          `${JSON.stringify(k)}:${stable((valeur as Record<string, unknown>)[k])}`,
      )
      .join(',')}}`;
  return JSON.stringify(valeur);
}

export function sectionsPourDto(
  s: SectionsImportees,
  catalogue: CatalogueSections,
  avertissements: string[],
): SectionsDto {
  const inconnus = {
    modules: new Set<string>(),
    ressources: new Set<string>(),
  };
  const dto: SectionsDto['dto'] = {};

  if (s.backgroundProfessionnel)
    dto.backgroundProfessionnel = s.backgroundProfessionnel;

  // Module suivi à plusieurs périodes : la plus récente (une année l'emporte sur « avant 2020 »).
  const annees = new Map<string, number | null>();
  for (const { code: reponse, annee } of s.modules ?? []) {
    for (const code of eclater(reponse, (c) => catalogue.libelleModule(c))) {
      const id = catalogue.module(code);
      if (!id) {
        inconnus.modules.add(code);
        continue;
      }
      const deja = annees.get(id);
      if (deja === undefined || (annee ?? 0) > (deja ?? 0))
        annees.set(id, annee);
    }
  }
  const validations = [...annees].map(([moduleFormationId, annee]) => ({
    moduleFormationId,
    ...(annee !== null ? { anneeValidation: annee } : {}),
  }));
  if (s.anneeEnrolement !== undefined || validations.length)
    dto.parcoursFormation = {
      ...(s.anneeEnrolement !== undefined
        ? { anneeEnrolement: s.anneeEnrolement }
        : {}),
      validations,
    };

  const dotations = new Set<string>();
  for (const reponse of s.ressources ?? []) {
    for (const code of eclater(reponse, (c) => catalogue.nomRessource(c))) {
      const id = catalogue.ressource(code);
      if (id) dotations.add(id);
      else inconnus.ressources.add(code);
    }
  }
  if (dotations.size)
    dto.dotations = [...dotations].map((ressourceId) => ({ ressourceId }));

  if (s.activites) dto.activites = s.activites;
  if (s.supervision) dto.supervision = s.supervision;
  if (s.contrat) dto.contrat = s.contrat;
  if (s.difficultes) dto.difficultes = s.difficultes;

  if (s.besoinRenforcement !== undefined)
    dto.besoinRenforcement = s.besoinRenforcement;
  const besoins = new Set<string>();
  for (const reponse of s.modulesBesoin ?? []) {
    for (const code of eclater(reponse, (c) => catalogue.libelleModule(c))) {
      const id = catalogue.module(code);
      if (id) besoins.add(id);
      else inconnus.modules.add(code);
    }
  }
  if (besoins.size) {
    dto.besoinsRenforcementModuleIds = [...besoins];
    dto.besoinRenforcement ??= true;
  }

  if (inconnus.modules.size)
    avertissements.push(
      `Module(s) absent(s) du catalogue, non repris : ${[...inconnus.modules].join(', ')}`,
    );
  if (inconnus.ressources.size)
    avertissements.push(
      `Équipement(s) ou intrant(s) absent(s) du catalogue, non repris : ${[...inconnus.ressources].join(', ')}`,
    );

  return {
    dto,
    empreinte: createHash('sha256').update(stable(dto)).digest('hex'),
  };
}

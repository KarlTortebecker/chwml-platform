import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { QueryAuditDto } from './dto/query-audit.dto';

/** Libellé métier de chaque entité tracée, pour ne pas exposer un nom de classe. */
const LIBELLE_ENTITE: Record<string, string> = {
  Ascp: 'Fiche ASCp',
  CategorieAscp: "Catégorie d'ASC",
  ParcoursFormation: 'Parcours de formation',
  ValidationModule: 'Module validé',
  Activite: 'Activité menée',
  Supervision: 'Supervision',
  Contrat: 'Contrat',
  DifficulteRencontree: 'Difficulté rencontrée',
  ZoneIntervention: "Zone d'intervention",
  Affectation: 'Affectation FOSA',
  DotationRessource: 'Dotation',
  BesoinRenforcement: 'Besoin en renforcement',
  User: 'Utilisateur',
  Role: 'Rôle',
  Permission: 'Permission',
  RolePermission: 'Permission de rôle',
  UserRoleAssignment: 'Affectation de rôle',
  Menu: 'Entrée de menu',
  DemandeModification: 'Demande de modification',
  Localite: 'Localité',
  StructureSanitaire: 'Structure sanitaire',
  Connexion: 'Connexion',
  ModuleFormation: 'Module de formation',
  Ressource: 'Équipement ou intrant',
  ChampFormulaire: 'Champ ajouté au formulaire',
  ChampBaseConfig: 'Réglage d’un champ de base',
  ParametreGouvernance: 'Régime d’un attribut',
  AccordPartage: 'Accord de partage',
};

/** Actions du journal ASCp et opérations du journal générique, en clair. */
const LIBELLE_ACTION: Record<string, string> = {
  INSERT: 'Création',
  UPDATE: 'Modification',
  REMOVE: 'Suppression',
  CREATION: 'Création',
  MODIFICATION: 'Modification',
  VALIDATION: 'Validation',
  REJET: 'Rejet',
  CHANGEMENT_STATUT: 'Changement de statut',
  SUPPRESSION_LOGIQUE: 'Désactivation',
  CONNEXION: 'Connexion réussie',
  CONNEXION_ECHEC: 'Échec de connexion',
};

/**
 * Champs qui identifient une entité pour un lecteur humain, par ordre de
 * préférence. Ils sont lus dans l'instantané déjà stocké dans la ligne
 * d'audit : aucune jointure supplémentaire, et la valeur reste celle du moment
 * de l'opération même si l'entité a été renommée depuis.
 */
const CHAMPS_IDENTIFIANTS = [
  'codeAscp',
  'nomComplet',
  'email',
  'libelle',
  'nom',
  'code',
  'attribut',
];

/**
 * Colonnes de clé étrangère rencontrées dans les instantanés, et façon d'en
 * tirer un libellé.
 *
 * Une ligne d'audit sur une entité de liaison (affectation de rôle, permission
 * de rôle) ne contient que des UUID : « Role id : dce0b989-… ». Résoudre ces
 * références à la lecture — et non à l'écriture — présente deux avantages :
 * le journal déjà enregistré devient lisible rétroactivement, et la table
 * d'audit n'est pas alourdie de libellés dupliqués à chaque opération.
 */
const REFERENCES: Record<string, { table: string; libelle: string }> = {
  userId: {
    table: 'users',
    libelle: `TRIM(COALESCE(prenom,'')||' '||COALESCE(nom,''))`,
  },
  utilisateurId: {
    table: 'users',
    libelle: `TRIM(COALESCE(prenom,'')||' '||COALESCE(nom,''))`,
  },
  creeParId: {
    table: 'users',
    libelle: `TRIM(COALESCE(prenom,'')||' '||COALESCE(nom,''))`,
  },
  valideParId: {
    table: 'users',
    libelle: `TRIM(COALESCE(prenom,'')||' '||COALESCE(nom,''))`,
  },
  soumisParId: {
    table: 'users',
    libelle: `TRIM(COALESCE(prenom,'')||' '||COALESCE(nom,''))`,
  },
  examineParId: {
    table: 'users',
    libelle: `TRIM(COALESCE(prenom,'')||' '||COALESCE(nom,''))`,
  },
  modifieParId: {
    table: 'users',
    libelle: `TRIM(COALESCE(prenom,'')||' '||COALESCE(nom,''))`,
  },
  roleId: { table: 'roles', libelle: 'libelle' },
  permissionId: { table: 'permissions', libelle: 'code' },
  ascpId: {
    table: 'ascp',
    libelle: `TRIM(COALESCE("codeAscp",'')||' '||COALESCE("nomComplet",''))`,
  },
  moduleFormationId: { table: 'modules_formation', libelle: 'libelle' },
  ressourceId: { table: 'ressources', libelle: 'nom' },
  localiteId: { table: 'localites', libelle: 'nom' },
  quartierId: { table: 'localites', libelle: 'nom' },
  structureRattachementActuelleId: {
    table: 'structures_sanitaires',
    libelle: 'nom',
  },
  structureSanitaireId: { table: 'structures_sanitaires', libelle: 'nom' },
};

/** Entités dont la désignation se construit à partir de leurs références. */
const ENTITES_DE_LIAISON: Record<string, string[]> = {
  UserRoleAssignment: ['userId', 'roleId'],
  RolePermission: ['roleId', 'permissionId'],
  ValidationModule: ['moduleFormationId'],
  DotationRessource: ['ressourceId'],
  BesoinRenforcement: ['moduleFormationId'],
  ZoneIntervention: ['localiteId'],
};

const EST_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface LigneBrute {
  id: string;
  source: 'ascp' | 'generique';
  entite: string;
  entiteId: string;
  ascpId: string | null;
  action: string;
  horodatage: Date;
  utilisateurId: string | null;
  utilisateurNom: string | null;
  utilisateurPrenom: string | null;
  utilisateurEmail: string | null;
  avant: Record<string, unknown> | null;
  apres: Record<string, unknown> | null;
}

@Injectable()
export class AuditService {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /**
   * Journal unifié : les deux tables d'audit sont assemblées par UNION ALL
   * avant tri et pagination.
   *
   * Sans cela, le journal consultable ignorait complètement la gestion des
   * ASCp — l'essentiel de l'activité du registre — puisque celle-ci vit dans
   * `ascp_audit_log` (table dédiée à FK réelle) et non dans `audit_log`, alors
   * que le §10 exige de conserver et de consulter l'historique des profils.
   * Le tri et la pagination se font en SQL et non en mémoire : les deux tables
   * grossissent indépendamment, assembler deux pages déjà paginées
   * produirait un journal incohérent.
   */
  async rechercher(query: QueryAuditDto) {
    const {
      entite,
      entiteId,
      utilisateurId,
      operation,
      dateDebut,
      dateFin,
      page,
      limit,
    } = query;

    const taille = limit ?? 20;
    const numero = page ?? 1;

    const conditions: string[] = [];
    const params: unknown[] = [];
    const ajouter = (sql: string, valeur: unknown) => {
      params.push(valeur);
      conditions.push(sql.replace('?', `$${params.length}`));
    };

    if (entite) ajouter('j.entite = ?', entite);
    if (entiteId) ajouter('j."entiteId" = ?', entiteId);
    if (utilisateurId) ajouter('j."utilisateurId" = ?', utilisateurId);
    // Le filtre d'action accepte le vocabulaire des deux journaux
    // (INSERT/UPDATE/REMOVE et CREATION/MODIFICATION/VALIDATION…) : côté
    // interface, l'utilisateur choisit un libellé, pas une table.
    if (operation) ajouter('j.action = ?', operation);
    if (dateDebut) ajouter('j.horodatage >= ?', new Date(dateDebut));
    if (dateFin) ajouter('j.horodatage <= ?', new Date(dateFin));

    const filtre = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const journal = `
      SELECT id, 'generique' AS source, entite, "entiteId", NULL::uuid AS "ascpId",
             operation::text AS action, horodatage, "utilisateurId", avant, apres
        FROM audit_log
      UNION ALL
      SELECT id, 'ascp' AS source, COALESCE("entiteSource", 'Ascp') AS entite,
             "ascpId"::text AS "entiteId", "ascpId",
             action::text AS action, horodatage, "utilisateurId",
             "anciennesValeurs" AS avant, "nouvellesValeurs" AS apres
        FROM ascp_audit_log
    `;

    const [{ total }] = await this.dataSource.query<{ total: number }[]>(
      `SELECT COUNT(*)::int AS total FROM (${journal}) j ${filtre}`,
      params,
    );

    const lignes = await this.dataSource.query<LigneBrute[]>(
      `SELECT j.*, u.nom AS "utilisateurNom", u.prenom AS "utilisateurPrenom",
              u.email AS "utilisateurEmail"
         FROM (${journal}) j
         LEFT JOIN users u ON u.id = j."utilisateurId"
         ${filtre}
        ORDER BY j.horodatage DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, taille, (numero - 1) * taille],
    );

    const libelles = await this.resoudreReferences(lignes);

    return {
      data: lignes.map((l) => this.presenter(l, libelles)),
      // Dictionnaire partagé par toute la page : le frontend y traduit les
      // identifiants affichés dans le comparatif avant/après.
      libelles: Object.fromEntries(libelles),
      total: Number(total),
      page: numero,
      limit: taille,
      pages: Math.ceil(Number(total) / taille),
    };
  }

  /**
   * Traduit en une poignée de requêtes tous les identifiants référencés par la
   * page : les UUID sont d'abord regroupés par table cible, puis résolus par
   * un `IN` unique. Résoudre ligne par ligne multiplierait les allers-retours
   * sans rien apporter.
   */
  private async resoudreReferences(
    lignes: LigneBrute[],
  ): Promise<Map<string, string>> {
    // Regroupé par nom de table, et non par une clé composite
    // « table|expression » : les expressions de libellé contiennent
    // l'opérateur de concaténation SQL `||`, qu'un découpage sur « | »
    // tronquerait silencieusement.
    const parTable = new Map<
      string,
      { expression: string; ids: Set<string> }
    >();

    for (const ligne of lignes) {
      for (const instantane of [ligne.avant, ligne.apres]) {
        for (const [champ, valeur] of Object.entries(instantane ?? {})) {
          const reference = REFERENCES[champ];
          if (
            !reference ||
            typeof valeur !== 'string' ||
            !EST_UUID.test(valeur)
          )
            continue;
          const entree = parTable.get(reference.table) ?? {
            expression: reference.libelle,
            ids: new Set<string>(),
          };
          entree.ids.add(valeur);
          parTable.set(reference.table, entree);
        }
      }
    }

    const libelles = new Map<string, string>();
    for (const [table, { expression, ids }] of parTable) {
      const lignesResolues = await this.dataSource.query<
        { id: string; libelle: string | null }[]
      >(
        `SELECT id::text AS id, ${expression} AS libelle FROM "${table}" WHERE id = ANY($1::uuid[])`,
        [[...ids]],
      );
      for (const r of lignesResolues) {
        if (r.libelle?.trim()) libelles.set(r.id, r.libelle.trim());
      }
    }
    return libelles;
  }

  /**
   * Complète la ligne brute de tout ce qui la rend lisible sans avoir à
   * consulter une autre page : libellés d'entité et d'action, désignation de
   * la cible, identité de l'auteur. Le journal n'affichait jusqu'ici que des
   * UUID, inexploitables pour un auditeur.
   */
  private presenter(l: LigneBrute, libelles: Map<string, string>) {
    return {
      id: l.id,
      source: l.source,
      entite: l.entite,
      entiteLibelle: LIBELLE_ENTITE[l.entite] ?? l.entite,
      entiteId: l.entiteId,
      ascpId: l.ascpId,
      action: l.action,
      actionLibelle: LIBELLE_ACTION[l.action] ?? l.action,
      cible: this.designerCible(l, libelles),
      horodatage: l.horodatage,
      utilisateurId: l.utilisateurId,
      utilisateur: l.utilisateurId
        ? {
            id: l.utilisateurId,
            nom: l.utilisateurNom,
            prenom: l.utilisateurPrenom,
            email: l.utilisateurEmail,
            nomComplet:
              [l.utilisateurPrenom, l.utilisateurNom]
                .filter(Boolean)
                .join(' ') || l.utilisateurEmail,
          }
        : null,
      champsModifies: this.champsModifies(l.avant, l.apres),
      avant: l.avant,
      apres: l.apres,
    };
  }

  /**
   * Désignation lisible de l'entité touchée, extraite de l'instantané plutôt
   * que d'une jointure : « ASC-2026-000012 — ESSOMBA Jean » est exploitable
   * là où un UUID ne l'est pas, et reste juste même si la fiche a changé de
   * nom depuis l'opération.
   */
  private designerCible(l: LigneBrute, libelles: Map<string, string>): string {
    const source = l.apres ?? l.avant ?? {};

    // Entité de liaison : elle n'a pas de nom propre, elle se désigne par ce
    // qu'elle relie — « Karlin TCHOUMI → Point focal régional » plutôt qu'un
    // UUID qui n'apprend rien à l'auditeur.
    const champsLiaison = ENTITES_DE_LIAISON[l.entite];
    if (champsLiaison) {
      const parties = champsLiaison
        .map((champ) => {
          const valeur = source[champ];
          return typeof valeur === 'string'
            ? (libelles.get(valeur) ?? null)
            : null;
        })
        .filter(Boolean);
      if (parties.length) return parties.join(' → ');
    }

    const morceaux: string[] = [];
    for (const champ of CHAMPS_IDENTIFIANTS) {
      const valeur = source[champ];
      if (typeof valeur === 'string' && valeur.trim() && morceaux.length < 2) {
        morceaux.push(valeur.trim());
      }
    }
    if (morceaux.length) return morceaux.join(' — ');
    return `${LIBELLE_ENTITE[l.entite] ?? l.entite} ${l.entiteId.slice(0, 8)}…`;
  }

  private champsModifies(
    avant: Record<string, unknown> | null,
    apres: Record<string, unknown> | null,
  ): string[] {
    const cles = new Set([
      ...Object.keys(avant ?? {}),
      ...Object.keys(apres ?? {}),
    ]);
    const ignores = new Set(['createdAt', 'updatedAt']);
    return [...cles].filter(
      (c) =>
        !ignores.has(c) &&
        JSON.stringify(avant?.[c] ?? null) !==
          JSON.stringify(apres?.[c] ?? null),
    );
  }
}

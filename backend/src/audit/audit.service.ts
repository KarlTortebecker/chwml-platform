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

    return {
      data: lignes.map((l) => this.presenter(l)),
      total: Number(total),
      page: numero,
      limit: taille,
      pages: Math.ceil(Number(total) / taille),
    };
  }

  /**
   * Complète la ligne brute de tout ce qui la rend lisible sans avoir à
   * consulter une autre page : libellés d'entité et d'action, désignation de
   * la cible, identité de l'auteur. Le journal n'affichait jusqu'ici que des
   * UUID, inexploitables pour un auditeur.
   */
  private presenter(l: LigneBrute) {
    return {
      id: l.id,
      source: l.source,
      entite: l.entite,
      entiteLibelle: LIBELLE_ENTITE[l.entite] ?? l.entite,
      entiteId: l.entiteId,
      ascpId: l.ascpId,
      action: l.action,
      actionLibelle: LIBELLE_ACTION[l.action] ?? l.action,
      cible: this.designerCible(l),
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
   * que d'une jointure : « ASCP-2026-000012 — ESSOMBA Jean » est exploitable
   * là où un UUID ne l'est pas, et reste juste même si la fiche a changé de
   * nom depuis l'opération.
   */
  private designerCible(l: LigneBrute): string {
    const source = l.apres ?? l.avant ?? {};
    const morceaux: string[] = [];
    for (const champ of CHAMPS_IDENTIFIANTS) {
      const valeur = source[champ];
      if (typeof valeur === 'string' && valeur.trim() && morceaux.length < 2) {
        morceaux.push(valeur.trim());
      }
    }
    if (morceaux.length) return morceaux.join(' — ');
    // Aucun champ parlant (table de liaison, par exemple) : identifiant
    // tronqué, plus lisible qu'un UUID complet.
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

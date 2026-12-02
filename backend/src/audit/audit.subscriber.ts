import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  DataSource,
  EntityManager,
  EntityMetadata,
  EntitySubscriberInterface,
  InsertEvent,
  UpdateEvent,
  RemoveEvent,
} from 'typeorm';
import { ColumnMetadata } from 'typeorm/metadata/ColumnMetadata';
import { AuditLog, TypeOperationAudit } from './entities/audit-log.entity';
import {
  AscpAuditLog,
  TypeActionAudit,
} from '../ascp/entities/ascp-audit-log.entity';
import { Ascp } from '../ascp/entities/ascp.entity';
import {
  ENTITES_AUDITEES,
  EntiteAuditee,
  ClasseEntite,
} from './entites-auditees';
import { utilisateurCourant, actionAscpCourante } from './audit-context';
import { User } from '../users/entities/user.entity';

// Colonnes qui ne doivent jamais être copiées dans un journal consultable
// via l'API (GET /audit), même si l'entité elle-même est auditée.
const COLONNES_EXCLUES = new Map<ClasseEntite, Set<string>>([
  [User, new Set(['passwordHash'])],
]);

function instantane(
  target: ClasseEntite,
  columns: ColumnMetadata[],
  entity: Record<string, unknown> | undefined,
): Record<string, unknown> | null {
  if (!entity) return null;
  const exclues = COLONNES_EXCLUES.get(target);
  const snapshot: Record<string, unknown> = {};
  for (const column of columns) {
    if (exclues?.has(column.propertyPath)) continue;
    snapshot[column.propertyPath] = column.getEntityValue(entity);
  }
  return snapshot;
}

/** Clé primaire de la ligne : toutes les tables n'ont pas de colonne `id` (réglages de champs : `cle`). */
const identifiant = (
  metadata: EntityMetadata,
  entity: Record<string, unknown>,
): string => String(metadata.primaryColumns[0].getEntityValue(entity));

/**
 * Journalise automatiquement qui a fait quoi/quand/avant/après pour les
 * entités listées dans entites-auditees.ts, sans que les services aient à
 * s'en préoccuper. S'appuie sur le pattern déjà systématique dans ce backend
 * (findOne → mutate → repo.save) : beforeUpdate reçoit event.databaseEntity
 * (état en base) et event.entity (état en mémoire, pas encore persisté).
 *
 * Les entités de l'agrégat ASCp (catégories, formation, activités, contrat…)
 * écrivent dans `ascp_audit_log` avec l'ascpId résolu par l'extracteur déclaré
 * dans entites-auditees.ts, et le nom de l'entité mutée dans `entiteSource` :
 * l'historique d'une fiche (GET /ascp/:id/historique) est ainsi complet au
 * sens du §10, pas limité à la table racine.
 *
 * Enregistré via dataSource.subscribers.push(this) plutôt que l'option
 * `subscribers` de TypeOrmModule.forRootAsync, pour bénéficier de l'injection
 * de dépendances (pattern standard NestJS + TypeORM).
 */
@Injectable()
export class AuditSubscriber implements EntitySubscriberInterface {
  constructor(@InjectDataSource() dataSource: DataSource) {
    dataSource.subscribers.push(this);
  }

  async afterInsert(event: InsertEvent<any>): Promise<void> {
    const cible = event.metadata.target as ClasseEntite;
    const auditee = ENTITES_AUDITEES.get(cible);
    if (!auditee || !event.entity) return;

    const entite = event.entity as Record<string, unknown>;
    const apres = instantane(cible, event.metadata.columns, entite);

    if (auditee.sink === 'ascp') {
      await this.enregistrerAscp(event.manager, auditee, entite, {
        entiteSource: event.metadata.name,
        action: actionAscpCourante() ?? TypeActionAudit.CREATION,
        anciennesValeurs: null,
        nouvellesValeurs: apres,
      });
      return;
    }

    await this.enregistrerGenerique(event.manager, {
      entite: event.metadata.name,
      entiteId: identifiant(event.metadata, entite),
      operation: TypeOperationAudit.INSERT,
      utilisateurId: utilisateurCourant(),
      avant: null,
      apres,
    });
  }

  async beforeUpdate(event: UpdateEvent<any>): Promise<void> {
    const cible = event.metadata.target as ClasseEntite;
    const auditee = ENTITES_AUDITEES.get(cible);
    if (!auditee || !event.entity || !event.databaseEntity) return;
    if (!event.updatedColumns.length && !event.updatedRelations.length) return;

    const enBase = event.databaseEntity as Record<string, unknown>;
    const enMemoire = event.entity as Record<string, unknown>;
    const avant = instantane(cible, event.metadata.columns, enBase);
    const apres = instantane(cible, event.metadata.columns, enMemoire);

    if (auditee.sink === 'ascp') {
      await this.enregistrerAscp(event.manager, auditee, enBase, {
        entiteSource: event.metadata.name,
        action: actionAscpCourante() ?? TypeActionAudit.MODIFICATION,
        anciennesValeurs: avant,
        nouvellesValeurs: apres,
      });
      return;
    }

    await this.enregistrerGenerique(event.manager, {
      entite: event.metadata.name,
      entiteId: identifiant(event.metadata, enBase),
      operation: TypeOperationAudit.UPDATE,
      utilisateurId: utilisateurCourant(),
      avant,
      apres,
    });
  }

  async beforeRemove(event: RemoveEvent<any>): Promise<void> {
    const cible = event.metadata.target as ClasseEntite;
    const auditee = ENTITES_AUDITEES.get(cible);
    // Ascp n'a pas de suppression physique (voir AscpService) — un REMOVE
    // dessus n'a pas d'équivalent métier, volontairement ignoré. Ses
    // collections, elles, sont bien supprimées (remplacement complet lors
    // d'une mise à jour) et doivent laisser une trace.
    if (!auditee || cible === Ascp || !event.entity) return;

    const entite = event.entity as Record<string, unknown>;
    const avant = instantane(cible, event.metadata.columns, entite);

    if (auditee.sink === 'ascp') {
      await this.enregistrerAscp(event.manager, auditee, entite, {
        entiteSource: event.metadata.name,
        action: TypeActionAudit.SUPPRESSION_LOGIQUE,
        anciennesValeurs: avant,
        nouvellesValeurs: null,
      });
      return;
    }

    await this.enregistrerGenerique(event.manager, {
      entite: event.metadata.name,
      entiteId: identifiant(event.metadata, entite),
      operation: TypeOperationAudit.REMOVE,
      utilisateurId: utilisateurCourant(),
      avant,
      apres: null,
    });
  }

  private async enregistrerGenerique(
    manager: EntityManager,
    valeurs: Omit<AuditLog, 'id' | 'horodatage' | 'utilisateur'>,
  ): Promise<void> {
    const repo = manager.getRepository(AuditLog);
    await repo.save(repo.create(valeurs));
  }

  private async enregistrerAscp(
    manager: EntityManager,
    auditee: EntiteAuditee,
    source: Record<string, any>,
    valeurs: Pick<
      AscpAuditLog,
      'action' | 'entiteSource' | 'anciennesValeurs' | 'nouvellesValeurs'
    >,
  ): Promise<void> {
    const ascpId = await auditee.ascpId?.(source, manager);
    // Sans ASCp identifiable, la FK de ascp_audit_log ne peut pas être
    // satisfaite : on renonce à la ligne plutôt que de faire échouer la
    // transaction métier qui l'a déclenchée.
    if (!ascpId) return;

    const repo = manager.getRepository(AscpAuditLog);
    await repo.save(
      repo.create({ ...valeurs, ascpId, utilisateurId: utilisateurCourant() }),
    );
  }
}

import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import {
  DataSource,
  EntitySubscriberInterface,
  InsertEvent,
  UpdateEvent,
  RemoveEvent,
} from 'typeorm';
import { ColumnMetadata } from 'typeorm/metadata/ColumnMetadata';
import { AuditLog, TypeOperationAudit } from './entities/audit-log.entity';
import { AscpAuditLog, TypeActionAudit } from '../ascp/entities/ascp-audit-log.entity';
import { ENTITES_AUDITEES } from './entites-auditees';
import { utilisateurCourant } from './audit-context';
import { User } from '../users/entities/user.entity';

// Colonnes qui ne doivent jamais être copiées dans un journal consultable
// via l'API (GET /audit), même si l'entité elle-même est auditée.
const COLONNES_EXCLUES = new Map<Function, Set<string>>([
  [User, new Set(['passwordHash'])],
]);

function instantane(
  target: Function,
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

/**
 * Journalise automatiquement qui a fait quoi/quand/avant/après pour les
 * entités listées dans entites-auditees.ts, sans que les services aient à
 * s'en préoccuper. S'appuie sur le pattern déjà systématique dans ce backend
 * (findOne → mutate → repo.save) : beforeUpdate reçoit event.databaseEntity
 * (état en base) et event.entity (état en mémoire, pas encore persisté).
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
    const sink = ENTITES_AUDITEES.get(event.metadata.target as Function);
    if (!sink || !event.entity) return;

    const apres = instantane(
      event.metadata.target as Function,
      event.metadata.columns,
      event.entity,
    );

    if (sink === 'ascp') {
      await this.enregistrerAscp(event.manager, {
        ascpId: event.entity.id,
        action: TypeActionAudit.CREATION,
        utilisateurId: utilisateurCourant(),
        anciennesValeurs: null,
        nouvellesValeurs: apres,
      });
      return;
    }

    await this.enregistrerGenerique(event.manager, {
      entite: event.metadata.name,
      entiteId: String(event.entity.id),
      operation: TypeOperationAudit.INSERT,
      utilisateurId: utilisateurCourant(),
      avant: null,
      apres,
    });
  }

  async beforeUpdate(event: UpdateEvent<any>): Promise<void> {
    const sink = ENTITES_AUDITEES.get(event.metadata.target as Function);
    if (!sink || !event.entity || !event.databaseEntity) return;
    if (!event.updatedColumns.length && !event.updatedRelations.length) return;

    const avant = instantane(
      event.metadata.target as Function,
      event.metadata.columns,
      event.databaseEntity,
    );
    const apres = instantane(
      event.metadata.target as Function,
      event.metadata.columns,
      event.entity,
    );

    if (sink === 'ascp') {
      await this.enregistrerAscp(event.manager, {
        ascpId: event.databaseEntity.id,
        action: TypeActionAudit.MODIFICATION,
        utilisateurId: utilisateurCourant(),
        anciennesValeurs: avant,
        nouvellesValeurs: apres,
      });
      return;
    }

    await this.enregistrerGenerique(event.manager, {
      entite: event.metadata.name,
      entiteId: String(event.databaseEntity.id),
      operation: TypeOperationAudit.UPDATE,
      utilisateurId: utilisateurCourant(),
      avant,
      apres,
    });
  }

  async beforeRemove(event: RemoveEvent<any>): Promise<void> {
    const sink = ENTITES_AUDITEES.get(event.metadata.target as Function);
    // Ascp n'a pas de suppression physique (voir AscpService) — un REMOVE
    // dessus n'a pas d'équivalent dans TypeActionAudit, volontairement ignoré.
    if (!sink || sink === 'ascp' || !event.entity) return;

    const avant = instantane(
      event.metadata.target as Function,
      event.metadata.columns,
      event.entity,
    );

    await this.enregistrerGenerique(event.manager, {
      entite: event.metadata.name,
      entiteId: String(event.entityId ?? event.entity.id),
      operation: TypeOperationAudit.REMOVE,
      utilisateurId: utilisateurCourant(),
      avant,
      apres: null,
    });
  }

  private async enregistrerGenerique(
    manager: UpdateEvent<any>['manager'],
    valeurs: Omit<AuditLog, 'id' | 'horodatage' | 'utilisateur'>,
  ): Promise<void> {
    const repo = manager.getRepository(AuditLog);
    await repo.save(repo.create(valeurs));
  }

  private async enregistrerAscp(
    manager: UpdateEvent<any>['manager'],
    valeurs: Omit<AscpAuditLog, 'id' | 'horodatage' | 'ascp' | 'utilisateur'>,
  ): Promise<void> {
    const repo = manager.getRepository(AscpAuditLog);
    await repo.save(repo.create(valeurs));
  }
}

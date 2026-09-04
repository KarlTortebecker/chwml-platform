import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLog } from './entities/audit-log.entity';
import { AuditSubscriber } from './audit.subscriber';
import { AuditService } from './audit.service';
import { AuditController } from './audit.controller';

/**
 * Journal d'audit applicatif (qui/quoi/quand/avant/après) — voir
 * entites-auditees.ts pour la liste des entités couvertes et
 * audit.subscriber.ts pour le mécanisme (EntitySubscriberInterface TypeORM).
 * AuditSubscriber n'a pas besoin d'importer AscpModule : il référence
 * AscpAuditLog directement et la résout via event.manager, toutes les
 * entités étant chargées globalement (autoLoadEntities, voir app.module.ts).
 */
@Module({
  imports: [TypeOrmModule.forFeature([AuditLog])],
  providers: [AuditSubscriber, AuditService],
  controllers: [AuditController],
})
export class AuditModule {}

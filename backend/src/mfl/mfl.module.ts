import {
  Injectable,
  Logger,
  Module,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeographieModule } from '../geographie/geographie.module';
import { SynchroMfl, ModeSynchroMfl } from './entities/synchro-mfl.entity';
import { MflClient } from './mfl.client';
import { MflController } from './mfl.controller';
import { MflSyncService } from './mfl-sync.service';

/**
 * Synchronisation périodique, désactivée par défaut : `MFL_SYNC_INTERVALLE_HEURES`
 * (ex. 24) la déclenche en mode incrémental, la première fois 5 minutes après le démarrage.
 */
@Injectable()
class PlanificationMfl
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly log = new Logger('PlanificationMfl');
  private minuteur: NodeJS.Timeout | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly client: MflClient,
    private readonly synchro: MflSyncService,
  ) {}

  onApplicationBootstrap() {
    const heures = Number(this.config.get('MFL_SYNC_INTERVALLE_HEURES'));
    if (!Number.isFinite(heures) || heures <= 0) return;
    if (!this.client.configuration()) {
      this.log.warn(
        'Synchronisation planifiée ignorée : configuration MFL incomplète',
      );
      return;
    }
    const lancer = () =>
      this.synchro
        .synchroniser({ mode: ModeSynchroMfl.INCREMENTAL, simuler: false })
        .then((s) => this.log.log(`Synchronisation MFL ${s.statut}`))
        .catch((e: Error) => this.log.error(e.message));
    this.minuteur = setTimeout(() => {
      void lancer();
      this.minuteur = setInterval(() => void lancer(), heures * 3_600_000);
    }, 5 * 60_000);
    this.log.log(`Synchronisation MFL planifiée toutes les ${heures} h`);
  }

  onApplicationShutdown() {
    if (this.minuteur) clearTimeout(this.minuteur);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([SynchroMfl]), GeographieModule],
  controllers: [MflController],
  providers: [MflClient, MflSyncService, PlanificationMfl],
  exports: [MflClient, MflSyncService],
})
export class MflModule {}

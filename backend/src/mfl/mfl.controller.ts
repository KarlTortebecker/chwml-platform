import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../acces/guards/permissions.guard';
import { RequirePermissions } from '../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../acces/constants/permissions.constants';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { MflClient, VARIABLES_MFL } from './mfl.client';
import { MflSyncService } from './mfl-sync.service';
import { SynchroniserMflDto } from './dto/synchroniser-mfl.dto';
import { MflError } from './mfl.types';

/**
 * Interopérabilité avec la MFL (S16). Réservée à ceux qui gèrent le référentiel :
 * la synchronisation écrit les formations sanitaires qu'alimente le formulaire.
 */
@ApiTags('mfl')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(PERMISSIONS.REFERENTIEL_MANAGE)
@Controller('mfl')
export class MflController {
  constructor(
    private readonly client: MflClient,
    private readonly synchro: MflSyncService,
  ) {}

  @Get('etat')
  @ApiOperation({
    summary:
      'Configuration (sans secrets) et dernière synchronisation de la MFL',
  })
  async etat() {
    const cfg = this.client.configuration();
    const [recentes, derniereReussie] = await Promise.all([
      this.synchro.lister(1),
      this.synchro.derniereReussie(),
    ]);
    return {
      configure: cfg !== null,
      hote: cfg ? new URL(cfg.baseUrl).host : null,
      variablesAttendues: VARIABLES_MFL,
      statutValidation: cfg?.statutValidation ?? null,
      derniere: recentes[0] ?? null,
      derniereReussie: derniereReussie
        ? { id: derniereReussie.id, debutLe: derniereReussie.debutLe }
        : null,
    };
  }

  @Post('connexion/tester')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Teste le login (OpenHIM + compte MFL) sans rien lire ni écrire ; renvoie le profil et les routes autorisées',
  })
  async tester() {
    try {
      const profil = await this.client.seConnecter();
      const urls = profil.urls ?? [];
      return {
        ok: true,
        utilisateur: profil.username ?? null,
        niveaux: (profil.tenants ?? []).map((t) => ({
          code: t.code ?? null,
          nom: t.nom ?? null,
          lectureSeule: t.readOnlyValue ?? null,
        })),
        roles: (profil.roles ?? []).map((r) => r.name ?? null),
        routesAutorisees: urls,
        exportDhisAutorise: urls.some((u) =>
          u.includes('/fosas/exporter/dhis'),
        ),
        exportFhirAutorise: urls.some((u) =>
          u.includes('/fosas/exporter/fhir'),
        ),
      };
    } catch (e) {
      if (e instanceof MflError) {
        return { ok: false, code: e.code, message: e.message };
      }
      throw e;
    }
  }

  @Post('synchronisations')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Lance une synchronisation des FOSA (simulation par défaut) et renvoie son rapport',
  })
  lancer(
    @Body() dto: SynchroniserMflDto,
    @CurrentUser() utilisateur: AuthenticatedUser,
  ) {
    return this.synchro.synchroniser(
      {
        mode: dto.mode,
        simuler: dto.simuler ?? true,
        desactiverAbsentes: dto.desactiverAbsentes,
        idRegion: dto.idRegion,
        idDistrict: dto.idDistrict,
      },
      utilisateur?.id ?? null,
    );
  }

  @Get('synchronisations')
  @ApiOperation({ summary: 'Historique des synchronisations' })
  historique(@Query('limite') limite?: string) {
    return this.synchro.lister(limite ? Number(limite) : 20);
  }
}

import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../acces/guards/permissions.guard';
import { RequirePermissions } from '../../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../../acces/constants/permissions.constants';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../acces/types/authenticated-user.type';
import { ModeImport } from '../entities/import-ascp.entity';
import { LancerImportDto } from './import-ascp.dto';
import { importAscpMulterOptions } from './import-ascp.multer';
import { gabaritCsv } from './import-ascp.lecture';
import { ImportAscpService } from './import-ascp.service';

/**
 * Import en masse des agents. Déclaré AVANT AscpController : `/ascp/import`
 * ne doit pas être capturé par `/ascp/:id`.
 */
@ApiTags('ascp-import')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@RequirePermissions(PERMISSIONS.ASCP_IMPORT)
@Controller('ascp/import')
export class ImportAscpController {
  constructor(private readonly service: ImportAscpService) {}

  @Post()
  @ApiOperation({
    summary:
      'Lance l’import d’un fichier .csv ou .xlsx ; répond aussitôt, le traitement se poursuit en arrière-plan',
  })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('fichier', importAscpMulterOptions))
  lancer(
    @UploadedFile() fichier: Express.Multer.File,
    @Body() dto: LancerImportDto,
    @CurrentUser() utilisateur: AuthenticatedUser,
  ) {
    if (!fichier) throw new BadRequestException('Fichier manquant');
    return this.service.lancer(
      fichier,
      {
        mode: dto.mode ?? ModeImport.UPSERT,
        // Par prudence, sans précision on simule.
        simulation: dto.simulation !== 'false',
        valider: dto.valider === 'true',
      },
      utilisateur,
    );
  }

  @Get()
  @ApiOperation({ summary: 'Derniers imports' })
  lister() {
    return this.service.lister();
  }

  @Get('modele')
  @ApiOperation({ summary: 'Gabarit CSV à remplir' })
  modele(@Res() res: Response) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="modele-import-agents.csv"',
    );
    res.send(gabaritCsv());
  }

  @Get(':id')
  @ApiOperation({ summary: 'Avancement et résultat d’un import' })
  obtenir(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.obtenir(id);
  }

  @Get(':id/rapport')
  @ApiOperation({ summary: 'Rapport des anomalies au format CSV' })
  async rapport(@Param('id', ParseUUIDPipe) id: string, @Res() res: Response) {
    const lot = await this.service.obtenir(id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="rapport-import-${id.slice(0, 8)}.csv"`,
    );
    res.send(this.service.rapportCsv(lot));
  }
}

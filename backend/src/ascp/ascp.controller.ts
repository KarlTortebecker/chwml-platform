import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { I18nService, I18nContext } from 'nestjs-i18n';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../acces/guards/permissions.guard';
import { RequirePermissions } from '../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../acces/constants/permissions.constants';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { AscpService } from './ascp.service';
import { CreateAscpDto } from './dto/create-ascp.dto';
import { UpdateAscpDto } from './dto/update-ascp.dto';
import { FiltresGeoDto, QueryAscpDto } from './dto/query-ascp.dto';
import { QueryHistoriqueDto } from './dto/query-historique.dto';
import { QuerySyncDto } from './dto/query-sync.dto';
import { ChangerStatutDto } from './dto/changer-statut.dto';
import { RejeterAscpDto } from './dto/rejeter-ascp.dto';
import { ascpPhotoMulterOptions } from './ascp-photo.multer';

@ApiTags('ascp')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('ascp')
export class AscpController {
  constructor(
    private readonly ascpService: AscpService,
    private readonly i18n: I18nService,
  ) {}

  @Post()
  @RequirePermissions(PERMISSIONS.ASCP_CREATE)
  async create(
    @Body() dto: CreateAscpDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.ascpService.verifierCreation(dto, user);
    return this.ascpService.create(dto, user.id);
  }

  @Post('upload-photo')
  @RequirePermissions(PERMISSIONS.ASCP_CREATE)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('photo', ascpPhotoMulterOptions))
  uploadPhoto(@UploadedFile() file: Express.Multer.File) {
    const lang = I18nContext.current()?.lang;
    if (!file)
      throw new BadRequestException(
        this.i18n.t('ascp.photoManquante', { lang }),
      );
    return { url: `/uploads/ascp-photos/${file.filename}` };
  }

  @Get('photos/:nom')
  @RequirePermissions(PERMISSIONS.ASCP_READ)
  @ApiOperation({
    summary: 'Photo d’un agent, pour qui peut lire sa fiche',
  })
  async photo(
    @Param('nom') nom: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.sendFile(await this.ascpService.cheminPhoto(nom, user));
  }

  @Get()
  @RequirePermissions(PERMISSIONS.ASCP_READ)
  findAll(
    @Query() query: QueryAscpDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ascpService.findAll(query, user);
  }

  @Get('sync')
  @RequirePermissions(PERMISSIONS.ASCP_READ)
  @ApiOperation({
    summary:
      'Téléchargement incrémental des fiches (copie locale hors ligne), avec leurs collections',
  })
  synchro(
    @Query() query: QuerySyncDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ascpService.synchro(query, user);
  }

  @Get('facettes')
  @RequirePermissions(PERMISSIONS.ASCP_READ)
  @ApiOperation({
    summary:
      'Valeurs géographiques présentes dans les fiches, en cascade (filtre avancé)',
  })
  facettes(
    @Query() query: FiltresGeoDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ascpService.facettes(query, user);
  }

  @Get('stats')
  @RequirePermissions(PERMISSIONS.ASCP_STATS_READ)
  stats(@CurrentUser() user: AuthenticatedUser) {
    return this.ascpService.stats(user);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.ASCP_READ)
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.ascpService.findOneDetail(id, user);
  }

  /**
   * §10 (Gestion des ASC, obligatoire) : « conserver l'historique complet des
   * modifications d'un profil ASC ». Sous ASCP_READ et non AUDIT_READ —
   * l'onglet Historique fait partie de la fiche détail, accessible à tout
   * lecteur d'ASCp ; le journal transverse (GET /audit) reste sous AUDIT_READ.
   */
  @Get(':id/historique')
  @RequirePermissions(PERMISSIONS.ASCP_READ)
  @ApiOperation({ summary: 'Historique des modifications d’une fiche ASCp' })
  historique(
    @Param('id') id: string,
    @Query() query: QueryHistoriqueDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ascpService.historique(id, query, user);
  }

  // Chaîne de validation en trois étapes (manuel de gouvernance, POS-01) :
  // aire de santé → district → région → DOSTS. Chaque route porte la permission
  // de son étape ; l'état de départ et le périmètre sont contrôlés par le
  // service.
  @Patch(':id/soumettre')
  @RequirePermissions(PERMISSIONS.ASCP_SUBMIT)
  @ApiOperation({ summary: 'Soumettre la fiche au district (1re étape)' })
  soumettre(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.ascpService.transiter(id, 'soumettre', user);
  }

  @Patch(':id/enregistrer')
  @RequirePermissions(PERMISSIONS.ASCP_REGISTER)
  @ApiOperation({ summary: 'Enregistrer la fiche au district (2e étape)' })
  enregistrer(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.ascpService.transiter(id, 'enregistrer', user);
  }

  @Patch(':id/confirmer')
  @RequirePermissions(PERMISSIONS.ASCP_CONFIRM)
  @ApiOperation({ summary: 'Confirmer la fiche à la région (3e étape)' })
  confirmer(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.ascpService.transiter(id, 'confirmer', user);
  }

  @Patch(':id/valider')
  @RequirePermissions(PERMISSIONS.ASCP_VALIDATE)
  @ApiOperation({ summary: 'Valider la fiche à la DOSTS (validation finale)' })
  valider(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.ascpService.transiter(id, 'valider', user);
  }

  /**
   * Pas de @RequirePermissions : la permission requise dépend de l'étape où la
   * fiche attend (district, région ou central) ; c'est le service qui la lit.
   */
  @Patch(':id/rejeter')
  @ApiOperation({ summary: 'Rejeter la fiche avec motif (renvoi à l’auteur)' })
  rejeter(
    @Param('id') id: string,
    @Body() dto: RejeterAscpDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ascpService.transiter(id, 'rejeter', user, dto.motif);
  }

  /** §6.5 — suivi du statut (actif, inactif, décédé) avec date d'effet. */
  @Patch(':id/statut')
  @RequirePermissions(PERMISSIONS.ASCP_UPDATE)
  @ApiOperation({ summary: 'Changer le statut fonctionnel avec date d’effet' })
  async changerStatut(
    @Param('id') id: string,
    @Body() dto: ChangerStatutDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.ascpService.verifierModifiable(id, user);
    await this.ascpService.verifierEcriture(id, user);
    return this.ascpService.changerStatut(
      id,
      dto.statut,
      dto.dateEffet,
      user.id,
    );
  }

  /**
   * Sur une fiche déjà validée, la réponse n'est pas la fiche mise à jour
   * mais `{ demandeCreee: true, demandes, nombreAttributs }` : la
   * modification passe alors par le workflow d'examen (§10).
   */
  @Patch(':id')
  @RequirePermissions(PERMISSIONS.ASCP_UPDATE)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAscpDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.ascpService.verifierModifiable(id, user);
    await this.ascpService.verifierEcriture(id, user, dto.adresse);
    return this.ascpService.update(id, dto, user.id);
  }
}

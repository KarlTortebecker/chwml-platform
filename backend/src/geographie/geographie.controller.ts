import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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
import { I18nService, I18nContext } from 'nestjs-i18n';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../acces/guards/permissions.guard';
import { RequirePermissions } from '../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../acces/constants/permissions.constants';
import { LocalitesService } from './localites.service';
import { StructuresService } from './structures.service';
import { CreateLocaliteDto } from './dto/create-localite.dto';
import { UpdateLocaliteDto } from './dto/update-localite.dto';
import { QueryLocaliteDto } from './dto/query-localite.dto';
import { DesactiverLocaliteDto } from './dto/desactiver-localite.dto';
import { ImportLocalitesDto, ModeImport } from './dto/import-localites.dto';
import { CreateStructureDto } from './dto/create-structure.dto';
import { UpdateStructureDto } from './dto/update-structure.dto';
import { QueryStructureDto } from './dto/query-structure.dto';
import { localitesImportMulterOptions } from './localites-import.multer';

/**
 * Référentiel géographique (§9 section II, §10 « Localités & géographie » et
 * « Structures de rattachement »). Lecture ouverte aux porteurs de GEO_READ —
 * nécessaire à la saisie du formulaire ASCp ; écriture réservée à
 * REFERENTIEL_MANAGE.
 */
@ApiTags('geographie')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('geographie')
export class GeographieController {
  constructor(
    private readonly localitesService: LocalitesService,
    private readonly structuresService: StructuresService,
    private readonly i18n: I18nService,
  ) {}

  // ── Localités ─────────────────────────────────────────────────────────────

  @Get('localites')
  @RequirePermissions(PERMISSIONS.GEO_READ)
  @ApiOperation({
    summary:
      'Lister les localités (paginé). Par défaut, seules les localités actives sont renvoyées.',
  })
  listerLocalites(@Query() query: QueryLocaliteDto) {
    return this.localitesService.findAll(query);
  }

  // Déclaré avant `localites/:id` : sans cela, Nest interpréterait
  // « import-csv » comme un identifiant de localité.
  @Post('localites/import-csv')
  @RequirePermissions(PERMISSIONS.REFERENTIEL_MANAGE)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary:
      'Importer un CSV de localités (colonnes : type,nom,codeSource,parentCodeSource,validiteDebut)',
  })
  @UseInterceptors(FileInterceptor('fichier', localitesImportMulterOptions))
  importerCsv(
    @UploadedFile() fichier: Express.Multer.File,
    @Query() query: ImportLocalitesDto,
  ) {
    if (!fichier) {
      const lang = I18nContext.current()?.lang;
      throw new BadRequestException(
        this.i18n.t('geographie.fichierRequis', { lang }),
      );
    }
    return this.localitesService.importerCsv(
      fichier.buffer,
      query.mode ?? ModeImport.UPSERT,
    );
  }

  @Post('localites')
  @RequirePermissions(PERMISSIONS.REFERENTIEL_MANAGE)
  creerLocalite(@Body() dto: CreateLocaliteDto) {
    return this.localitesService.create(dto);
  }

  @Get('localites/:id')
  @RequirePermissions(PERMISSIONS.GEO_READ)
  lireLocalite(@Param('id', ParseUUIDPipe) id: string) {
    return this.localitesService.findOne(id);
  }

  @Get('localites/:id/enfants')
  @RequirePermissions(PERMISSIONS.GEO_READ)
  listerEnfants(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: QueryLocaliteDto,
  ) {
    return this.localitesService.findEnfants(
      id,
      query.inclureInactives ?? false,
    );
  }

  @Patch('localites/:id/desactiver')
  @RequirePermissions(PERMISSIONS.REFERENTIEL_MANAGE)
  @ApiOperation({
    summary:
      "Désactiver une localité en posant sa date de fin de validité. Refusé s'il reste des enfants actifs. Pas de suppression physique.",
  })
  desactiverLocalite(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DesactiverLocaliteDto,
  ) {
    return this.localitesService.desactiver(id, dto);
  }

  @Patch('localites/:id/reactiver')
  @RequirePermissions(PERMISSIONS.REFERENTIEL_MANAGE)
  @ApiOperation({
    summary:
      "Réactiver une localité désactivée en effaçant sa date de fin de validité. Refusé si son parent est encore désactivé.",
  })
  reactiverLocalite(@Param('id', ParseUUIDPipe) id: string) {
    return this.localitesService.reactiver(id);
  }

  @Patch('localites/:id')
  @RequirePermissions(PERMISSIONS.REFERENTIEL_MANAGE)
  modifierLocalite(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLocaliteDto,
  ) {
    return this.localitesService.update(id, dto);
  }

  // ── Structures sanitaires (FOSA) ──────────────────────────────────────────

  @Get('structures')
  @RequirePermissions(PERMISSIONS.GEO_READ)
  @ApiOperation({
    summary:
      'Lister les FOSA (§9 champs 28-32) — alimente le select de rattachement ASCp',
  })
  listerStructures(@Query() query: QueryStructureDto) {
    return this.structuresService.findAll(query);
  }

  @Post('structures')
  @RequirePermissions(PERMISSIONS.REFERENTIEL_MANAGE)
  creerStructure(@Body() dto: CreateStructureDto) {
    return this.structuresService.create(dto);
  }

  @Get('structures/:id')
  @RequirePermissions(PERMISSIONS.GEO_READ)
  lireStructure(@Param('id', ParseUUIDPipe) id: string) {
    return this.structuresService.findOne(id);
  }

  @Patch('structures/:id/desactiver')
  @RequirePermissions(PERMISSIONS.REFERENTIEL_MANAGE)
  desactiverStructure(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DesactiverLocaliteDto,
  ) {
    return this.structuresService.desactiver(id, dto);
  }

  @Patch('structures/:id/reactiver')
  @RequirePermissions(PERMISSIONS.REFERENTIEL_MANAGE)
  @ApiOperation({
    summary:
      "Réactiver une FOSA désactivée en effaçant sa date de fin de validité. Refusé si sa localité de rattachement est encore désactivée.",
  })
  reactiverStructure(@Param('id', ParseUUIDPipe) id: string) {
    return this.structuresService.reactiver(id);
  }

  @Patch('structures/:id')
  @RequirePermissions(PERMISSIONS.REFERENTIEL_MANAGE)
  modifierStructure(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStructureDto,
  ) {
    return this.structuresService.update(id, dto);
  }
}

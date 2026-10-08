import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../acces/guards/permissions.guard';
import { RequirePermissions } from '../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../acces/constants/permissions.constants';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import {
  ActiverChampDto,
  ConfigurerChampBaseDto,
  CreerChampDto,
  ModifierChampDto,
  ReordonnerChampsDto,
} from './dto/champ-formulaire.dto';
import { FormulaireService } from './formulaire.service';

/**
 * Formulaire modifiable. La lecture est ouverte à tout utilisateur connecté : le
 * formulaire de saisie en a besoin. La modification est réservée à qui détient
 * `FORMULAIRE_MANAGE` — le Super-administrateur de la DOSTS (réunion du
 * 07/10/2026).
 */
@ApiTags('formulaire')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('formulaire')
export class FormulaireController {
  constructor(private readonly service: FormulaireService) {}

  @Get()
  @ApiOperation({ summary: 'Champs personnalisés actifs et version courante' })
  lire() {
    return this.service.lire();
  }

  @Get('admin')
  @RequirePermissions(PERMISSIONS.FORMULAIRE_MANAGE)
  @ApiOperation({ summary: 'Tous les champs, désactivés compris' })
  lireAdmin() {
    return this.service.lireAdmin();
  }

  @Post('champs')
  @RequirePermissions(PERMISSIONS.FORMULAIRE_MANAGE)
  @ApiOperation({ summary: 'Ajoute un champ (crée une version du formulaire)' })
  creer(@Body() dto: CreerChampDto, @CurrentUser() user: AuthenticatedUser) {
    return this.service.creer(dto, user.id);
  }

  @Patch('champs/:id')
  @RequirePermissions(PERMISSIONS.FORMULAIRE_MANAGE)
  @ApiOperation({
    summary: 'Modifie un champ (crée une version du formulaire)',
  })
  modifier(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ModifierChampDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.modifier(id, dto, user.id);
  }

  @Patch('champs/:id/activation')
  @RequirePermissions(PERMISSIONS.FORMULAIRE_MANAGE)
  @ApiOperation({
    summary: 'Désactive ou réactive un champ ; les données sont conservées',
  })
  activer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActiverChampDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.activer(id, dto.actif, user.id, dto.motif);
  }

  @Put('ordre')
  @RequirePermissions(PERMISSIONS.FORMULAIRE_MANAGE)
  @ApiOperation({ summary: 'Fixe l’ordre des champs' })
  reordonner(
    @Body() dto: ReordonnerChampsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.reordonner(dto, user.id);
  }

  @Get('base')
  @RequirePermissions(PERMISSIONS.FORMULAIRE_MANAGE)
  @ApiOperation({
    summary: 'Champs de base du formulaire et leur réglage éventuel',
  })
  lireBase() {
    return this.service.lireBase();
  }

  @Put('base/:cle')
  @RequirePermissions(PERMISSIONS.FORMULAIRE_MANAGE)
  @ApiOperation({
    summary:
      'Règle un champ de base : libellé, aide, obligatoire, masquage, liste de valeurs',
  })
  configurerBase(
    @Param('cle') cle: string,
    @Body() dto: ConfigurerChampBaseDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.service.configurerBase(cle, dto, user.id);
  }

  @Delete('base/:cle')
  @RequirePermissions(PERMISSIONS.FORMULAIRE_MANAGE)
  @ApiOperation({ summary: 'Remet un champ de base dans l’état du code' })
  async reinitialiserBase(
    @Param('cle') cle: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    await this.service.reinitialiserBase(cle, user.id);
    return { reinitialise: true };
  }

  @Get('versions')
  @RequirePermissions(PERMISSIONS.FORMULAIRE_MANAGE)
  @ApiOperation({ summary: 'Historique des versions du formulaire' })
  historique() {
    return this.service.historique();
  }

  @Get('versions/:numero')
  @RequirePermissions(PERMISSIONS.FORMULAIRE_MANAGE)
  @ApiOperation({ summary: 'Une version, avec l’instantané de ses champs' })
  version(@Param('numero', ParseIntPipe) numero: number) {
    return this.service.version(numero);
  }
}

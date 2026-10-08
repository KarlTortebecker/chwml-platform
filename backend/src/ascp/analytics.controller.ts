import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../acces/guards/permissions.guard';
import { RequirePermissions } from '../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../acces/constants/permissions.constants';
import { AnalyticsService } from './analytics.service';
import { QueryAnalyticsDto } from './dto/query-analytics.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';

/** Tableau de bord analytique (S17) — mêmes permissions que /ascp/stats. */
@ApiTags('ascp-analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('ascp/analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('champs')
  @RequirePermissions(PERMISSIONS.ASCP_STATS_READ)
  champsPersonnalises(
    @Query() query: QueryAnalyticsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.analyticsService.champsPersonnalises(query, user);
  }

  @Get()
  @RequirePermissions(PERMISSIONS.ASCP_STATS_READ)
  obtenirIndicateurs(
    @Query() query: QueryAnalyticsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.analyticsService.obtenirIndicateurs(query, user);
  }
}

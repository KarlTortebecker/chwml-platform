import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../acces/guards/permissions.guard';
import { RequirePermissions } from '../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../acces/constants/permissions.constants';
import { AnalyticsService } from './analytics.service';
import { QueryAnalyticsDto } from './dto/query-analytics.dto';

/** Tableau de bord analytique (S17) — mêmes permissions que /ascp/stats. */
@ApiTags('ascp-analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('ascp/analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ASCP_STATS_READ)
  obtenirIndicateurs(@Query() query: QueryAnalyticsDto) {
    return this.analyticsService.obtenirIndicateurs(query);
  }
}

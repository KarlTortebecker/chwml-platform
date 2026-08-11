import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import { User } from '../users/entities/user.entity';
import { AgentsService } from './agents.service';
import { CreateAgentDto } from './dto/create-agent.dto';
import { QueryAgentDto } from './dto/query-agent.dto';

@ApiTags('agents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('agents')
export class AgentsController {
  constructor(private readonly agentsService: AgentsService) {}

  @Post()
  @Roles(Role.ADMIN, Role.AGENT_SAISIE)
  create(@Body() dto: CreateAgentDto, @CurrentUser() user: User) {
    return this.agentsService.create(dto, user.id);
  }

  @Get()
  @Roles(Role.ADMIN, Role.SUPERVISEUR, Role.AGENT_SAISIE, Role.LECTEUR)
  findAll(@Query() query: QueryAgentDto) {
    return this.agentsService.findAll(query);
  }

  @Get('stats')
  @Roles(Role.ADMIN, Role.SUPERVISEUR)
  stats() {
    return this.agentsService.stats();
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.SUPERVISEUR, Role.AGENT_SAISIE, Role.LECTEUR)
  findOne(@Param('id') id: string) {
    return this.agentsService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.AGENT_SAISIE)
  update(@Param('id') id: string, @Body() dto: Partial<CreateAgentDto>, @CurrentUser() user: User) {
    return this.agentsService.update(id, dto, user.id);
  }
}

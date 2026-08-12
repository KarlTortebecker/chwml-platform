import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import { User } from '../users/entities/user.entity';
import { AscpService } from './ascp.service';
import { CreateAscpDto } from './dto/create-ascp.dto';
import { QueryAscpDto } from './dto/query-ascp.dto';

@ApiTags('ascp')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('ascp')
export class AscpController {
  constructor(private readonly ascpService: AscpService) {}

  @Post()
  @Roles(Role.ADMIN, Role.AGENT_SAISIE)
  create(@Body() dto: CreateAscpDto, @CurrentUser() user: User) {
    return this.ascpService.create(dto, user.id);
  }

  @Get()
  @Roles(Role.ADMIN, Role.SUPERVISEUR, Role.AGENT_SAISIE, Role.LECTEUR)
  findAll(@Query() query: QueryAscpDto) {
    return this.ascpService.findAll(query);
  }

  @Get('stats')
  @Roles(Role.ADMIN, Role.SUPERVISEUR)
  stats() {
    return this.ascpService.stats();
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.SUPERVISEUR, Role.AGENT_SAISIE, Role.LECTEUR)
  findOne(@Param('id') id: string) {
    return this.ascpService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.AGENT_SAISIE)
  update(
    @Param('id') id: string,
    @Body() dto: Partial<CreateAscpDto>,
    @CurrentUser() user: User,
  ) {
    return this.ascpService.update(id, dto, user.id);
  }
}

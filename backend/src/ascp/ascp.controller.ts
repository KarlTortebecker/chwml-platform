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
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../acces/guards/permissions.guard';
import { RequirePermissions } from '../acces/decorators/require-permissions.decorator';
import { PERMISSIONS } from '../acces/constants/permissions.constants';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../acces/types/authenticated-user.type';
import { AscpService } from './ascp.service';
import { CreateAscpDto } from './dto/create-ascp.dto';
import { QueryAscpDto } from './dto/query-ascp.dto';
import { ascpPhotoMulterOptions } from './ascp-photo.multer';

@ApiTags('ascp')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('ascp')
export class AscpController {
  constructor(private readonly ascpService: AscpService) {}

  @Post()
  @RequirePermissions(PERMISSIONS.ASCP_CREATE)
  create(@Body() dto: CreateAscpDto, @CurrentUser() user: AuthenticatedUser) {
    return this.ascpService.create(dto, user.id);
  }

  @Post('upload-photo')
  @RequirePermissions(PERMISSIONS.ASCP_CREATE)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('photo', ascpPhotoMulterOptions))
  uploadPhoto(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('Aucun fichier reçu');
    return { url: `/uploads/ascp-photos/${file.filename}` };
  }

  @Get()
  @RequirePermissions(PERMISSIONS.ASCP_READ)
  findAll(@Query() query: QueryAscpDto) {
    return this.ascpService.findAll(query);
  }

  @Get('stats')
  @RequirePermissions(PERMISSIONS.ASCP_STATS_READ)
  stats() {
    return this.ascpService.stats();
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.ASCP_READ)
  findOne(@Param('id') id: string) {
    return this.ascpService.findOneDetail(id);
  }

  @Patch(':id/valider')
  @RequirePermissions(PERMISSIONS.ASCP_VALIDATE)
  valider(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.ascpService.valider(id, user.id);
  }

  @Patch(':id/rejeter')
  @RequirePermissions(PERMISSIONS.ASCP_VALIDATE)
  rejeter(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.ascpService.rejeter(id, user.id);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.ASCP_UPDATE)
  update(
    @Param('id') id: string,
    @Body() dto: Partial<CreateAscpDto>,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ascpService.update(id, dto, user.id);
  }
}

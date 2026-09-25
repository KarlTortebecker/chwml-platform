import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

/**
 * Sonde de joignabilité, publique et sans accès base : l'application hors
 * ligne s'en sert pour distinguer « pas de réseau » de « serveur joignable »
 * (`navigator.onLine` seul ment derrière un Wi-Fi sans accès Internet).
 */
@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Le serveur répond' })
  ok() {
    return { status: 'ok', heure: new Date().toISOString() };
  }
}

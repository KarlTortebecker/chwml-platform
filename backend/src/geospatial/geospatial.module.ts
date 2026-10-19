import { Module } from '@nestjs/common';
import { AscpModule } from '../ascp/ascp.module';
import { GeospatialController } from './geospatial.controller';
import { GeospatialService } from './geospatial.service';

@Module({
  imports: [AscpModule],
  controllers: [GeospatialController],
  providers: [GeospatialService],
})
export class GeospatialModule {}

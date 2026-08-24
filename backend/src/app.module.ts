import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { AccesModule } from './acces/acces.module';
import { GeographieModule } from './geographie/geographie.module';
import { ReferentielsModule } from './referentiels/referentiels.module';
import { AscpModule } from './ascp/ascp.module';
import { GouvernanceModule } from './gouvernance/gouvernance.module';
import { AuditModule } from './audit/audit.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env'] }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        type: 'postgres',
        url: cfg.getOrThrow('DATABASE_URL'),
        autoLoadEntities: true,
        synchronize: cfg.get('NODE_ENV') !== 'production',
        logging: cfg.get('NODE_ENV') === 'development',
      }),
    }),
    AccesModule,
    UsersModule,
    AuthModule,
    GeographieModule,
    ReferentielsModule,
    AscpModule,
    GouvernanceModule,
    AuditModule,
  ],
})
export class AppModule {}

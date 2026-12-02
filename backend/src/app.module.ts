import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  I18nModule,
  AcceptLanguageResolver,
  QueryResolver,
  HeaderResolver,
} from 'nestjs-i18n';
import { join } from 'path';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { AccesModule } from './acces/acces.module';
import { GeographieModule } from './geographie/geographie.module';
import { ReferentielsModule } from './referentiels/referentiels.module';
import { AscpModule } from './ascp/ascp.module';
import { GouvernanceModule } from './gouvernance/gouvernance.module';
import { FormulaireModule } from './formulaire/formulaire.module';
import { AuditModule } from './audit/audit.module';
import { MflModule } from './mfl/mfl.module';
import { GeospatialModule } from './geospatial/geospatial.module';
import { HealthController } from './common/health.controller';

@Module({
  controllers: [HealthController],
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env'] }),
    // S13 — i18n backend : messages d'erreur NestJS localisés fr/en. Résolution
    // par ?lang=, en-tête X-Lang, ou Accept-Language (dans cet ordre), repli fr.
    I18nModule.forRoot({
      fallbackLanguage: 'fr',
      loaderOptions: {
        path: join(__dirname, '/i18n/'),
        watch: true,
      },
      resolvers: [
        { use: QueryResolver, options: ['lang'] },
        new HeaderResolver(['x-lang']),
        AcceptLanguageResolver,
      ],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        type: 'postgres',
        url: cfg.getOrThrow('DATABASE_URL'),
        autoLoadEntities: true,
        // Développement : le schéma suit les entités (synchronize). Production : il ne change que par migrations,
        // rejouées au démarrage (la référence initiale ne fait rien sur une base déjà créée).
        synchronize: cfg.get('NODE_ENV') !== 'production',
        migrationsRun: cfg.get('NODE_ENV') === 'production',
        migrations: [join(__dirname, 'database', 'migrations', '*.js')],
        logging: cfg.get('NODE_ENV') === 'development',
        // Connexions simultanées à la base (10 par défaut dans `pg`) : un tableau de bord lance une dizaine de requêtes
        // d'un coup, et dix connexions suffisent à faire attendre tous les autres utilisateurs.
        extra: { max: Number(cfg.get('DB_POOL_MAX') ?? 20) },
      }),
    }),
    AccesModule,
    UsersModule,
    AuthModule,
    GeographieModule,
    ReferentielsModule,
    AscpModule,
    GouvernanceModule,
    FormulaireModule,
    AuditModule,
    MflModule,
    GeospatialModule,
  ],
})
export class AppModule {}

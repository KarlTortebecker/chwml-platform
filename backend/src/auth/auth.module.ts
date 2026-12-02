import { Module } from '@nestjs/common';
import { JwtModule, JwtSignOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { UsersModule } from '../users/users.module';
import { AccesModule } from '../acces/acces.module';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { LimiteTentatives } from './limite-tentatives';
import { AucunSecondFacteur, SecondFacteur } from './second-facteur';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLog } from '../audit/entities/audit-log.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([AuditLog]),
    UsersModule,
    AccesModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        secret: cfg.getOrThrow<string>('JWT_SECRET'),
        // Durée de la session : JWT_EXPIRY (ex. 8h, 30m), 8 heures par défaut. Pas de renouvellement : reconnexion à l'échéance.
        signOptions: {
          expiresIn: (cfg.get<string>('JWT_EXPIRY') ??
            '8h') as JwtSignOptions['expiresIn'],
        },
      }),
    }),
  ],
  providers: [
    AuthService,
    JwtStrategy,
    LimiteTentatives,
    // Double authentification : remplacer cette implémentation quand la solution sera choisie.
    { provide: SecondFacteur, useClass: AucunSecondFacteur },
  ],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}

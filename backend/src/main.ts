import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { I18nValidationPipe, I18nValidationExceptionFilter } from 'nestjs-i18n';
import { join } from 'path';
import { mkdirSync } from 'fs';
import { AppModule } from './app.module';
import { AuditContextInterceptor } from './audit/audit-context.interceptor';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Fichiers uploadés (photos ASCp) — hors du préfixe /api, servis en statique.
  // Multer n'auto-crée pas ses dossiers de destination.
  mkdirSync(join(process.cwd(), 'uploads', 'ascp-photos'), { recursive: true });
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });

  app.setGlobalPrefix(process.env.API_PREFIX ?? 'api/v1');

  app.useGlobalPipes(
    new I18nValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  // Traduit fr/en les erreurs 400 de validation (messages construits avec
  // i18nValidationMessage()) selon la langue résolue par I18nModule.
  app.useGlobalFilters(new I18nValidationExceptionFilter());
  app.useGlobalInterceptors(new AuditContextInterceptor());

  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') ?? ['http://localhost:5173'],
  });

  const cfg = new DocumentBuilder()
    .setTitle('CHWML API')
    .setDescription('Plateforme nationale CHWML — SNT Partners × CHAI Cameroun')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, cfg));

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`CHWML API démarrée sur http://localhost:${port}/api/v1`);
  console.log(`Swagger : http://localhost:${port}/api/docs`);
}
bootstrap();

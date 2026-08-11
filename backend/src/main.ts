import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix(process.env.API_PREFIX ?? 'api/v1');

  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
  );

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

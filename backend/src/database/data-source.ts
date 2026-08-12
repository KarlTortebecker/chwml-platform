import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';

dotenv.config();

/**
 * DataSource CLI, distincte de la configuration NestJS de app.module.ts
 * (TypeOrmModule.forRootAsync). Sert aux migrations : `synchronize` génère
 * le schéma depuis les entités en dev, mais les objets hors entités
 * (extensions Postgres, séquences) doivent passer par une migration —
 * voir migrations/1755014400000-InitExtensionsAndSequences.ts et
 * docs/analyse-technique-modele-domaine-ASCp.md §5.
 */
export const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: ['src/**/*.entity.ts'],
  migrations: ['src/database/migrations/*.ts'],
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
});

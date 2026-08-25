import { BadRequestException } from '@nestjs/common';
import { memoryStorage, type FileFilterCallback } from 'multer';
import type { Request } from 'express';
import { extname } from 'path';

const EXTENSIONS_AUTORISEES = ['.csv', '.txt'];
const TAILLE_MAX_OCTETS = 10 * 1024 * 1024; // 10 Mo — largement au-delà d'une MFL nationale

/**
 * Config Multer pour l'import CSV du référentiel géographique. Contrairement à
 * la photo ASCp (stockage disque, voir ascp-photo.multer.ts), le fichier est
 * gardé en mémoire : il est parsé puis jeté, aucune raison de le persister.
 */
export const localitesImportMulterOptions = {
  storage: memoryStorage(),
  limits: { fileSize: TAILLE_MAX_OCTETS },
  fileFilter: (
    _req: Request,
    file: Express.Multer.File,
    cb: FileFilterCallback,
  ) => {
    const ext = extname(file.originalname).toLowerCase();
    if (!EXTENSIONS_AUTORISEES.includes(ext)) {
      cb(
        new BadRequestException(
          'Format non supporté : fournir un fichier .csv',
        ),
      );
      return;
    }
    cb(null, true);
  },
};

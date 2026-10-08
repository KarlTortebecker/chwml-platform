import { BadRequestException } from '@nestjs/common';
import { memoryStorage, type FileFilterCallback } from 'multer';
import type { Request } from 'express';
import { extname } from 'path';

const EXTENSIONS_AUTORISEES = ['.csv', '.txt', '.xlsx'];
const TAILLE_MAX_OCTETS = 30 * 1024 * 1024; // 30 Mo : 40 000 lignes en Excel pèsent 5 à 10 Mo

/** Fichier gardé en mémoire : analysé puis jeté, jamais persisté. */
export const importAscpMulterOptions = {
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
          'Format non supporté : fournir un fichier .csv ou .xlsx',
        ),
      );
      return;
    }
    cb(null, true);
  },
};

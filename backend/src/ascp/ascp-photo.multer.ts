import { BadRequestException } from '@nestjs/common';
import { diskStorage, type FileFilterCallback } from 'multer';
import type { Request } from 'express';
import { extname } from 'path';
import { randomUUID } from 'crypto';

/** Nom attribué à l'envoi : un identifiant aléatoire suivi d'une extension autorisée (aucun chemin possible). */
export const NOM_PHOTO = /^[0-9a-f-]{36}\.(jpe?g|png|webp)$/i;
const EXTENSIONS_AUTORISEES = ['.jpg', '.jpeg', '.png', '.webp'];
const TAILLE_MAX_OCTETS = 5 * 1024 * 1024; // 5 Mo

/**
 * Config Multer pour la photo d'identification ASCp (§9 champ 21) — stockage
 * disque local (pas de blob en base, recommandation DBA, voir
 * docs/analyse-technique-modele-domaine-ASCp.md §5). Nom de fichier
 * randomisé pour éviter toute collision/traversal depuis le nom d'origine.
 */
export const ascpPhotoMulterOptions = {
  storage: diskStorage({
    destination: './uploads/ascp-photos',
    filename: (
      _req: Request,
      file: Express.Multer.File,
      cb: (error: Error | null, filename: string) => void,
    ) => {
      const ext = extname(file.originalname).toLowerCase();
      cb(null, `${randomUUID()}${ext}`);
    },
  }),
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
          'Format de photo non supporté (jpg, png, webp uniquement)',
        ),
      );
      return;
    }
    cb(null, true);
  },
};

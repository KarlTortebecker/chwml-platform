import 'reflect-metadata';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import * as dotenv from 'dotenv';

dotenv.config();

/**
 * Création du premier compte administrateur d'une installation neuve.
 *
 * `seed` crée des comptes de démonstration aux mots de passe connus : il ne doit jamais servir hors
 * développement. Ce script crée UN compte, avec le mot de passe fourni, qui devra être changé à la
 * première connexion. À lancer après `seed:catalogue` (les rôles doivent exister).
 *
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed:admin
 *   Facultatifs : ADMIN_NOM, ADMIN_PRENOM, ADMIN_ROLE (ADMIN_NATIONAL par défaut ; ADMIN_SYSTEME possible).
 *
 * Idempotent : si l'adresse existe déjà, ni le mot de passe ni les rôles ne sont modifiés ; ADMIN_ROLE, précisé
 * explicitement, ajoute ce rôle au compte existant.
 *
 * Compte administrateur verrouillé (mot de passe perdu, aucun autre administrateur) : ADMIN_REINITIALISER=oui remplace
 * le mot de passe du compte existant, le réactive et exige un nouveau changement à la prochaine connexion.
 */
async function main(): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const motDePasse = process.env.ADMIN_PASSWORD;
  const roleCode = process.env.ADMIN_ROLE ?? 'ADMIN_NATIONAL';
  if (!email || !motDePasse) {
    throw new Error('Renseigner ADMIN_EMAIL et ADMIN_PASSWORD.');
  }
  if (motDePasse.length < 12) {
    throw new Error('ADMIN_PASSWORD : 12 caractères au minimum.');
  }

  const ds = new DataSource({
    type: 'postgres',
    url: process.env.DATABASE_URL,
  });
  await ds.initialize();
  try {
    const [role] = await ds.query<{ id: string }[]>(
      'SELECT id FROM roles WHERE code = $1',
      [roleCode],
    );
    if (!role) {
      throw new Error(
        `Rôle ${roleCode} introuvable : lancer d'abord « npm run seed:catalogue ».`,
      );
    }

    let [utilisateur] = await ds.query<{ id: string }[]>(
      'SELECT id FROM users WHERE LOWER(email) = $1',
      [email],
    );
    const existait = Boolean(utilisateur);
    if (utilisateur && process.env.ADMIN_REINITIALISER === 'oui') {
      await ds.query(
        `UPDATE users SET "passwordHash" = $1, "mustChangePassword" = true, actif = true, "updatedAt" = now() WHERE id = $2`,
        [await bcrypt.hash(motDePasse, 12), utilisateur.id],
      );
      console.log(
        `✓  mot de passe de ${email} réinitialisé (compte réactivé, changement exigé à la prochaine connexion)`,
      );
    } else if (utilisateur) {
      console.log(`⚠  ${email} existe déjà : mot de passe inchangé.`);
    } else {
      const hash = await bcrypt.hash(motDePasse, 12);
      [utilisateur] = await ds.query<{ id: string }[]>(
        `INSERT INTO users (email, "passwordHash", nom, prenom, "mustChangePassword")
         VALUES ($1, $2, $3, $4, true) RETURNING id`,
        [
          email,
          hash,
          process.env.ADMIN_NOM ?? 'Administrateur',
          process.env.ADMIN_PRENOM ?? 'Plateforme',
        ],
      );
      console.log(
        `✓  ${email} créé (changement de mot de passe exigé à la première connexion)`,
      );
    }

    // Un compte existant ne reçoit jamais un rôle par défaut : sans ADMIN_ROLE explicite, on ne touche pas à ses rôles
    // (réinitialiser le mot de passe d'un point focal ne doit pas le rendre administrateur national).
    if (existait && process.env.ADMIN_ROLE === undefined) {
      console.log(
        '   rôles du compte inchangés (préciser ADMIN_ROLE pour en ajouter un).',
      );
      return;
    }
    const [deja] = await ds.query<{ id: string }[]>(
      'SELECT id FROM user_role_assignments WHERE "userId" = $1 AND "roleId" = $2 AND "dateFin" IS NULL',
      [utilisateur.id, role.id],
    );
    if (!deja) {
      await ds.query(
        'INSERT INTO user_role_assignments ("userId", "roleId") VALUES ($1, $2)',
        [utilisateur.id, role.id],
      );
      console.log(`✓  rôle ${roleCode} attribué`);
    }
  } finally {
    await ds.destroy();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

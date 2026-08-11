import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from '../users/entities/user.entity';
import { Role } from '../common/enums/role.enum';
import * as dotenv from 'dotenv';

dotenv.config();

const ds = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [User],
  synchronize: true,
});

async function seed() {
  await ds.initialize();
  const repo = ds.getRepository(User);

  const users = [
    {
      email: 'admin@chwml.cm',
      password: 'Admin@CHWML2026!',
      nom: 'CHWML',
      prenom: 'Admin',
      roles: [Role.ADMIN],
    },
    {
      email: 'karlin@sntpartners.cm',
      password: 'Karlin@CHWML2026!',
      nom: 'TCHOUMI',
      prenom: 'Karlin',
      roles: [Role.ADMIN, Role.AGENT_SAISIE],
    },
    {
      email: 'daniel@sntpartners.cm',
      password: 'Daniel@CHWML2026!',
      nom: 'NGANTCHOU',
      prenom: 'Daniel',
      roles: [Role.SUPERVISEUR],
    },
  ];

  for (const u of users) {
    const existing = await repo.findOne({ where: { email: u.email } });
    if (existing) {
      console.log(`⚠  ${u.email} existe déjà — ignoré`);
      continue;
    }
    const passwordHash = await bcrypt.hash(u.password, 12);
    await repo.save(repo.create({ ...u, passwordHash }));
    console.log(`✓  ${u.email} créé (rôles: ${u.roles.join(', ')})`);
  }

  await ds.destroy();
  console.log('\n✅ Seed terminé');
}

seed().catch((e) => { console.error(e); process.exit(1); });

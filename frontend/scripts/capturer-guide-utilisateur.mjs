// Captures d'écran pour le guide utilisateur et les modules de formation, par profil, sur l'environnement de démonstration
// (agents FICTIFS : voir tools/livrables/demo/creer-environnement-demo.sh et frontend/scripts/serveur-demo.mjs).
//
// Usage :  DEMO_PASSWORD=... node scripts/capturer-guide-utilisateur.mjs [dossier] [url]
// Défaut : dossier ../docs/livrables/captures-guide, url http://localhost:5174.
// Ne jamais le lancer contre l'environnement de développement ou de production : il photographie des données personnelles.
// Produit une image par page et par profil, et `acces-par-profil.json` : menus visibles et pages réellement accessibles
// à chaque profil (contrôle de la matrice des permissions).
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const motDePasse = process.env.DEMO_PASSWORD;
if (!motDePasse) {
  console.error('Renseigner DEMO_PASSWORD (mot de passe des comptes de démonstration).');
  process.exit(1);
}
const dossier = resolve(process.argv[2] ?? '../docs/livrables/captures-guide');
const base = (process.argv[3] ?? 'http://localhost:5174').replace(/\/$/, '');
const PROFILS = {
  gestionnaire: 'admin.demo@exemple.cm',
  systeme: 'systeme.demo@exemple.cm',
  region: 'region.demo@exemple.cm',
  district: 'district.demo@exemple.cm',
  aire: 'aire.demo@exemple.cm',
  controleur: 'controle.demo@exemple.cm',
  partenaire: 'partenaire.demo@exemple.cm',
};
const PAGES = [
  ['dashboard', '/dashboard'], ['agents', '/agents'], ['nouvelle-fiche', '/agents/new'], ['analytique', '/analytique'],
  ['geospatial', '/geospatial'], ['demandes', '/demandes'], ['doublons', '/doublons'], ['import', '/import-agents'],
  ['utilisateurs', '/utilisateurs'], ['roles', '/admin/roles'], ['localites', '/admin/localites'],
  ['gouvernance', '/admin/gouvernance'], ['formulaire', '/admin/formulaire'], ['audit', '/audit'], ['synchronisation', '/synchronisation'],
];

mkdirSync(dossier, { recursive: true });
const navigateur = await chromium.launch(process.env.CHWML_NAVIGATEUR ? { channel: process.env.CHWML_NAVIGATEUR } : {});
const acces = {};

for (const [profil, email] of Object.entries(PROFILS)) {
  const contexte = await navigateur.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'fr-FR' });
  await contexte.addInitScript(() => localStorage.setItem('chwml_lang', 'fr'));
  const page = await contexte.newPage();
  const sortie = join(dossier, profil);
  mkdirSync(sortie, { recursive: true });
  await page.goto(`${base}/login`);
  if (profil === 'gestionnaire') await page.screenshot({ path: join(dossier, '00-connexion.png') });
  await page.fill('input[placeholder*="mail"]', email);
  await page.fill('input[type="password"]', motDePasse);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 20_000 });
  await page.waitForLoadState('networkidle');
  const menu = await page.locator('.ant-menu-item, .ant-layout-sider .ant-menu-title-content').allInnerTexts();
  acces[profil] = { compte: email, menu: [...new Set(menu.map((t) => t.trim()).filter(Boolean))], pages: {} };
  for (const [nom, chemin] of PAGES) {
    await page.goto(`${base}${chemin}`);
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1200);
    const atteinte = new URL(page.url()).pathname === chemin;
    acces[profil].pages[nom] = atteinte;
    if (atteinte) await page.screenshot({ path: join(sortie, `${nom}.png`) });
  }
  await contexte.close();
  console.log(profil, 'menu :', acces[profil].menu.join(' | '));
}
writeFileSync(join(dossier, 'acces-par-profil.json'), JSON.stringify(acces, null, 2));
await navigateur.close();

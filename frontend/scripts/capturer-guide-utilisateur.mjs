// Captures d'écran du guide utilisateur et des modules de formation, par profil, sur l'environnement de démonstration
// (agents FICTIFS : voir tools/livrables/demo/creer-environnement-demo.sh et frontend/scripts/serveur-demo.mjs).
//
// Usage :  DEMO_PASSWORD=... DEMO_IDS='{"aire_corriger":"…",…}' node scripts/capturer-guide-utilisateur.mjs [dossier] [url]
// Défaut : dossier ../docs/livrables/captures-guide, url http://localhost:5174 (Node 22 requis).
// LANGUE=en : interface en anglais (pour la version anglaise du guide) ; défaut fr. Dossier conseillé : ../docs/livrables/captures-guide-en.
// Ne jamais le lancer contre l'environnement de développement ou de production : il photographie des données personnelles.
// DEMO_IDS : identifiants de fiches de démonstration (aire_corriger, aire_brouillon, district_soumise, region_enregistree,
// national_confirmee, validee), voir tools/livrables/demo/README.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const motDePasse = process.env.DEMO_PASSWORD;
const ids = JSON.parse(process.env.DEMO_IDS ?? '{}');
if (!motDePasse || !ids.validee) {
  console.error('Renseigner DEMO_PASSWORD et DEMO_IDS.');
  process.exit(1);
}
const langue = process.env.LANGUE === 'en' ? 'en' : 'fr';
// Libellés de l'interface sur lesquels le script clique ou qu'il remplit : ils changent avec la langue.
const T = langue === 'en'
  ? { nom: /SURNAME/, suivant: /Next/, filtres: /More filters/, nouvelUtilisateur: /New user/, roleContributeur: 'Contributor' }
  : { nom: /NOM/, suivant: /Suivant/, filtres: /Plus de filtres/, nouvelUtilisateur: /Nouvel utilisateur/, roleContributeur: 'Contributeur' };
const dossier = resolve(process.argv[2] ?? '../docs/livrables/captures-guide');
const base = (process.argv[3] ?? 'http://localhost:5174').replace(/\/$/, '');
mkdirSync(dossier, { recursive: true });
const navigateur = await chromium.launch(process.env.CHWML_NAVIGATEUR ? { channel: process.env.CHWML_NAVIGATEUR } : {});

async function session(email, hauteur = 900) {
  const ctx = await navigateur.newContext({ viewport: { width: 1440, height: hauteur }, deviceScaleFactor: 1, locale: langue === 'en' ? 'en-GB' : 'fr-FR' });
  await ctx.addInitScript((l) => localStorage.setItem('chwml_lang', l), langue);
  const page = await ctx.newPage();
  await page.goto(`${base}/login`);
  await page.fill('input[placeholder*="mail" i]', email);
  await page.fill('input[type="password"]', motDePasse);
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 20_000 });
  await page.waitForLoadState('networkidle');
  return { ctx, page };
}
const photo = async (page, nom, plein = false) => {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(1200);
  await page.screenshot({ path: join(dossier, `${nom}.png`), fullPage: plein });
  console.log('  ', nom);
};
const aller = async (page, chemin) => { await page.goto(`${base}${chemin}`); await page.waitForLoadState('networkidle').catch(() => {}); };

// -- connexion (avant identification)
if (!process.env.SEULEMENT) {
  const ctx = await navigateur.newContext({ viewport: { width: 1440, height: 900 }, locale: langue === 'en' ? 'en-GB' : 'fr-FR' });
  await ctx.addInitScript((l) => localStorage.setItem('chwml_lang', l), langue);
  const page = await ctx.newPage();
  await page.goto(`${base}/login`);
  await photo(page, '01-connexion');
  await ctx.close();
}

// -- chef d'aire de santé : registre, saisie en cinq étapes, fiche à corriger
console.log('aire');
if (!process.env.SEULEMENT || process.env.SEULEMENT === 'aire') {
  const { ctx, page } = await session('aire.demo@exemple.cm');
  await photo(page, 'aire-01-menu-registre');
  await aller(page, '/agents');
  await photo(page, 'aire-02-registre');
  await aller(page, `/agents/${ids.aire_corriger}`);
  await photo(page, 'aire-03-fiche-a-corriger');
  await aller(page, `/agents/${ids.aire_brouillon}`);
  await photo(page, 'aire-04-fiche-brouillon');
  await aller(page, '/agents/new');
  // Saisie fictive : les champs obligatoires de chaque étape doivent être remplis pour passer à la suivante.
  await page.getByPlaceholder(T.nom).first().fill('KAMGA Josiane').catch(() => {});
  await page.waitForTimeout(500);
  await photo(page, 'aire-05-saisie-etape1');
  for (let i = 2; i <= 5; i++) {
    await page.getByRole('button', { name: T.suivant }).click().catch(() => {});
    await page.waitForTimeout(900);
    if (i === 2) {
      const region = page.locator('.ant-select').first();
      await region.click().catch(() => {});
      await page.keyboard.type('Centre').catch(() => {});
      await page.waitForTimeout(800);
      await page.locator('.ant-select-dropdown:visible .ant-select-item-option').first().click().catch(() => {});
      await page.waitForTimeout(600);
    }
    await photo(page, `aire-0${4 + i}-saisie-etape${i}`);
  }
  await aller(page, '/synchronisation');
  await photo(page, 'aire-10-synchronisation');
  await ctx.close();
}

// -- équipe cadre de district : enregistrer ou rejeter, demandes, doublons
console.log('district');
if (!process.env.SEULEMENT || process.env.SEULEMENT === 'district') {
  const { ctx, page } = await session('district.demo@exemple.cm');
  await photo(page, 'district-01-tableau-de-bord');
  await aller(page, `/agents/${ids.district_soumise}`);
  await photo(page, 'district-02-fiche-soumise');
  await aller(page, '/agents');
  await photo(page, 'district-03-registre');
  await page.getByText(T.filtres).first().click().catch(() => {});
  await page.waitForTimeout(700);
  await photo(page, 'district-04-filtres');
  await aller(page, '/demandes');
  await photo(page, 'district-05-demandes');
  await aller(page, '/doublons');
  await photo(page, 'district-06-doublons');
  await ctx.close();
}

// -- point focal régional : confirmer
console.log('region');
if (!process.env.SEULEMENT || process.env.SEULEMENT === 'region') {
  const { ctx, page } = await session('region.demo@exemple.cm');
  await photo(page, 'region-01-tableau-de-bord');
  await aller(page, `/agents/${ids.region_enregistree}`);
  await photo(page, 'region-02-fiche-enregistree');
  await aller(page, '/analytique');
  await photo(page, 'region-03-analytique');
  await ctx.close();
}

// -- gestionnaire national : valider, import, formulaire, comptes, audit
console.log('gestionnaire');
if (!process.env.SEULEMENT || process.env.SEULEMENT === 'gestionnaire') {
  const { ctx, page } = await session('admin.demo@exemple.cm');
  await photo(page, 'gest-01-tableau-de-bord');
  await aller(page, `/agents/${ids.national_confirmee}`);
  await photo(page, 'gest-02-fiche-confirmee');
  await aller(page, `/agents/${ids.validee}`);
  await photo(page, 'gest-03-fiche-validee');
  await aller(page, '/import-agents');
  await photo(page, 'gest-04-import');
  await aller(page, '/utilisateurs');
  await photo(page, 'gest-05-utilisateurs');
  await page.getByRole('button', { name: T.nouvelUtilisateur }).click();
  await page.waitForSelector('.ant-modal');
  await page.locator('#roleId').click();
  await page.locator('.ant-select-dropdown:visible .ant-select-item-option', { hasText: T.roleContributeur }).first().click();
  await page.waitForTimeout(700);
  await photo(page, 'gest-06-creation-compte-territoire');
  await page.keyboard.press('Escape');
  await aller(page, '/admin/roles');
  await photo(page, 'gest-07-roles');
  await aller(page, '/admin/formulaire');
  await photo(page, 'gest-08-outil-de-collecte');
  await aller(page, '/admin/gouvernance');
  await photo(page, 'gest-09-gouvernance');
  await aller(page, '/audit');
  await photo(page, 'gest-10-audit');
  await aller(page, '/analytique');
  await photo(page, 'gest-11-analytique');
  await aller(page, '/geospatial');
  await photo(page, 'gest-12-geospatial');
  await aller(page, '/admin/formations');
  await photo(page, 'gest-13-journal-formation');
  await aller(page, '/admin/incidents');
  await photo(page, 'gest-14-journal-incidents');
  await ctx.close();
}

// -- utilisateur en lecture : menu restreint
console.log('partenaire');
if (!process.env.SEULEMENT || process.env.SEULEMENT === 'partenaire') {
  const { ctx, page } = await session('partenaire.demo@exemple.cm');
  await photo(page, 'lecture-01-tableau-de-bord');
  await aller(page, '/utilisateurs');
  await photo(page, 'lecture-02-acces-refuse');
  await ctx.close();
}
await navigateur.close();

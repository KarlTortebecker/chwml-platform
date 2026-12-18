// Capture, une image par carte, des graphiques et indicateurs des tableaux de bord
// (rapport préliminaire : réunion du 09/10/2026).
//
// Usage (API et front déjà démarrés, comme pour les tests e2e) :
//   CHWML_EMAIL=... CHWML_PASSWORD=... node scripts/capturer-tableaux-de-bord.mjs [dossier] [url]
// Par défaut : dossier ../captures-rapport (ignoré par git), url http://localhost:5173.
// Options : CHWML_LANGUE=en pour les captures en anglais ; CHWML_NAVIGATEUR=chrome (ou msedge)
// pour utiliser le navigateur installé quand celui de Playwright n'est pas téléchargé.
//
// Les images reflètent les données de la base visée : sur un environnement de
// développement, ce sont des fiches de test. Relancer sur les données réelles
// avant de les remettre au rapport.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const email = process.env.CHWML_EMAIL;
const motDePasse = process.env.CHWML_PASSWORD;
if (!email || !motDePasse) {
  console.error('Renseigner CHWML_EMAIL et CHWML_PASSWORD (compte avec accès au tableau de bord).');
  process.exit(1);
}
const dossier = resolve(process.argv[2] ?? '../captures-rapport');
const base = (process.argv[3] ?? 'http://localhost:5173').replace(/\/$/, '');
const langue = process.env.CHWML_LANGUE === 'en' ? 'en' : 'fr';

const PAGES = [
  { chemin: '/dashboard', prefixe: '1-tableau-de-bord' },
  { chemin: '/analytique', prefixe: '2-analytique' },
];

const slug = (texte) =>
  texte
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

mkdirSync(dossier, { recursive: true });
const navigateur = await chromium.launch(
  process.env.CHWML_NAVIGATEUR ? { channel: process.env.CHWML_NAVIGATEUR } : {},
);
const contexte = await navigateur.newContext({
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 2,
  locale: langue === 'en' ? 'en-US' : 'fr-FR',
});
await contexte.addInitScript((l) => localStorage.setItem('chwml_lang', l), langue);
const page = await contexte.newPage();

await page.goto(`${base}/login`);
await page.fill('input[placeholder*="mail"]', email);
await page.fill('input[type="password"]', motDePasse);
await page.click('button[type="submit"]');
await page.waitForURL('**/dashboard', { timeout: 15_000 });

const journal = [];
for (const { chemin, prefixe } of PAGES) {
  await page.goto(`${base}${chemin}`);
  await page.waitForLoadState('networkidle');
  // Un rechargement verrouille les données hors ligne : on les déverrouille comme à l'écran.
  const verrou = page.locator('input[type="password"]');
  if (await verrou.isVisible()) {
    await verrou.fill(motDePasse);
    await page.click('button[type="submit"]');
    await verrou.waitFor({ state: 'hidden' });
    await page.waitForLoadState('networkidle');
  }
  // Squelettes de chargement et cartes (fonds de carte) : on laisse le temps de se dessiner.
  await page.waitForFunction(() => !document.querySelector('.ant-skeleton-active'), null, { timeout: 30_000 }).catch(() => {});
  await page.waitForTimeout(3000);


  const cartes = page.locator('.ant-card');
  const total = await cartes.count();
  let rang = 0;
  for (let i = 0; i < total; i++) {
    const carte = cartes.nth(i);
    // Seulement les cartes de premier niveau (pas celles imbriquées dans une autre carte).
    if (await carte.evaluate((el) => el.parentElement?.closest('.ant-card') !== null)) continue;
    const boite = await carte.boundingBox();
    if (!boite || boite.height < 40) continue;
    const titre =
      (await carte.locator('.ant-card-head-title').first().innerText().catch(() => '')) ||
      (await carte.locator('.ant-statistic-title').first().innerText().catch(() => ''));
    // Une carte sans titre (barre de filtres, par exemple) n'a rien à montrer au rapport.
    if (!titre) continue;
    rang += 1;
    const nom = `${prefixe}-${String(rang).padStart(2, '0')}-${slug(titre) || 'carte'}.png`;
    await carte.scrollIntoViewIfNeeded();
    // Une carte étirée à la hauteur de sa voisine laisserait un grand vide blanc sous son contenu.
    await carte.evaluate((el) => { el.style.height = 'auto'; });
    // Les graphiques se redessinent (et s'animent) après ce changement de taille : on attend qu'ils soient finis.
    // Sans quoi le pointeur, resté sur un graphique, y laisse une info-bulle.
    await page.mouse.move(0, 0);
    await page.waitForTimeout(1500);
    await carte.screenshot({ path: join(dossier, nom), timeout: 120_000 });
    journal.push(nom);
  }

  // Page entière en dernier : les graphiques ont fini leur animation (prise trop tôt, les barres manquaient).
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(2000);
  await page.screenshot({ path: join(dossier, `${prefixe}-page-entiere.png`), fullPage: true, timeout: 120_000 });
  journal.push(`${prefixe}-page-entiere.png`);
}

writeFileSync(
  join(dossier, 'LISEZ-MOI.txt'),
  `Captures générées le ${new Date().toISOString()} depuis ${base} (langue ${langue}).\n` +
    `Les chiffres sont ceux de la base visée ; sur un environnement de développement, ce sont des données de test.\n\n` +
    journal.join('\n') +
    '\n',
);
await navigateur.close();
console.log(`${journal.length} images écrites dans ${dossier}`);
console.log(journal.join('\n'));

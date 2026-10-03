/**
 * Tests multi-rôles — vérifie que chaque rôle RBAC accède exactement
 * aux fonctionnalités prévues par la matrice §5.
 *
 * Rôles testés :
 *   ADMIN_NATIONAL        → tout (créer, modifier, valider, dashboard)
 *   POINT_FOCAL_REGIONAL  → lecture + valider, pas créer/modifier
 *   EQUIPE_CADRE_DISTRICT → créer + modifier, pas valider
 *   PARTENAIRE_TECHNIQUE  → stats dashboard seulement, pas créer
 *
 * Note Ant Design : Popconfirm rend son overlay (bouton OK "Valider") dans un
 * portal document.body même quand fermé. getByRole('button', {name:/^Valider$/})
 * trouverait 2 éléments → strict mode error → catch(() => false) → faux négatif.
 * Solution : .first() pour le trigger visible, .last() pour le OK du popup.
 */
import { test, expect, Page } from '@playwright/test';

async function loginAs(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.fill('input[placeholder*="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => !window.location.pathname.includes('/login'), { timeout: 10_000 });
}

async function goToFirstAscp(page: Page): Promise<void> {
  // page.goto OK ici : l'auth est synchrone (localStorage lu au chargement du module Zustand)
  await page.goto('/agents');
  await page.waitForSelector('table tbody tr', { timeout: 8_000 });
  // Cliquer le bouton Œil (toujours premier bouton dans Actions) — ciblage déterministe
  await page.locator('table tbody tr').first().getByRole('button').first().click();
  // Attendre que la fiche soit rendue (Descriptions n'apparaît que quand selected != null)
  await page.waitForSelector('.ant-descriptions', { timeout: 15_000 });
}

// helper pour éviter le strict-mode avec les boutons dupliqués par le portal Popconfirm
async function buttonVisible(page: Page, name: RegExp): Promise<boolean> {
  try {
    const count = await page.getByRole('button', { name }).count();
    if (count === 0) return false;
    return page.getByRole('button', { name }).first().isVisible();
  } catch {
    return false;
  }
}

// ─── ADMIN_NATIONAL ────────────────────────────────────────────────────────
test.describe('ADMIN_NATIONAL', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'admin@chwml.cm', 'Admin@CHWML2026!');
  });

  test('accès dashboard', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Vue d\'ensemble' })).toBeVisible();
  });

  test('accès registre ASCp', async ({ page }) => {
    await page.goto('/agents');
    await expect(page.getByRole('heading', { name: 'Registre ASC' })).toBeVisible();
  });

  test('bouton Nouvel ASC visible', async ({ page }) => {
    await page.goto('/agents');
    await expect(page.getByText('Nouvel ASC')).toBeVisible();
  });

  test('bouton Modifier visible sur fiche', async ({ page }) => {
    await goToFirstAscp(page);
    await expect(page.getByRole('button', { name: /Modifier/i })).toBeVisible();
  });

  test('une action de la chaîne de validation est proposée sur la fiche', async ({ page }) => {
    // Le gestionnaire national détient les quatre étapes : selon l'avancement de
    // la fiche, il voit soumettre, enregistrer, confirmer, valider ou rejeter.
    await goToFirstAscp(page);
    const proposee = await buttonVisible(page, /Soumettre|Enregistrer|Confirmer|Valider|Rejeter/i);
    expect(proposee).toBe(true);
  });
});

// ─── POINT_FOCAL_REGIONAL ──────────────────────────────────────────────────
test.describe('POINT_FOCAL_REGIONAL', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'pfr@chwml.cm', 'PFR@CHWML2026!');
  });

  test('accès dashboard', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Vue d\'ensemble' })).toBeVisible();
  });

  test('accès registre ASCp en lecture', async ({ page }) => {
    await page.goto('/agents');
    await expect(page.getByRole('heading', { name: 'Registre ASC' })).toBeVisible();
  });

  test('bouton Nouvel ASC ABSENT', async ({ page }) => {
    await page.goto('/agents');
    await page.waitForTimeout(800);
    await expect(page.getByText('Nouvel ASC')).not.toBeVisible();
  });

  test('bouton Modifier ABSENT sur fiche', async ({ page }) => {
    await goToFirstAscp(page);
    await expect(page.getByRole('button', { name: /Modifier/i })).not.toBeVisible();
  });

  test('bouton Valider ABSENT : la validation finale est réservée à la DOSTS', async ({ page }) => {
    await goToFirstAscp(page);
    await page.waitForTimeout(800);
    expect(await buttonVisible(page, /^Valider$/i)).toBe(false);
  });
});

// ─── EQUIPE_CADRE_DISTRICT ────────────────────────────────────────────────
test.describe('EQUIPE_CADRE_DISTRICT', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'ecd@chwml.cm', 'ECD@CHWML2026!');
  });

  test('accès registre ASCp', async ({ page }) => {
    await page.goto('/agents');
    await expect(page.getByRole('heading', { name: 'Registre ASC' })).toBeVisible();
  });

  test('bouton Nouvel ASC visible', async ({ page }) => {
    await page.goto('/agents');
    await page.waitForTimeout(800);
    await expect(page.getByText('Nouvel ASC')).toBeVisible();
  });

  test('bouton Modifier visible sur fiche', async ({ page }) => {
    await goToFirstAscp(page);
    await expect(page.getByRole('button', { name: /Modifier/i })).toBeVisible();
  });

  test('bouton Valider ABSENT sur fiche', async ({ page }) => {
    await goToFirstAscp(page);
    // canValidate = false → Popconfirm non monté → 0 boutons "Valider"/"Rejeter"
    expect(await page.getByRole('button', { name: /Valider/i }).count()).toBe(0);
    expect(await page.getByRole('button', { name: /Rejeter/i }).count()).toBe(0);
  });
});

// ─── PARTENAIRE_TECHNIQUE ─────────────────────────────────────────────────
test.describe('PARTENAIRE_TECHNIQUE', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, 'partenaire@chwml.cm', 'Partner@CHWML2026!');
  });

  test('accès dashboard — pas de bouton Nouvel ASC', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Vue d\'ensemble' })).toBeVisible();
    await page.goto('/agents');
    await page.waitForTimeout(800);
    await expect(page.getByText('Nouvel ASC')).not.toBeVisible();
  });
});

// ─── Workflow validation complet ──────────────────────────────────────────
test.describe('Workflow validation', () => {
  test('ADMIN peut valider puis rejeter une fiche', async ({ page }) => {
    await loginAs(page, 'admin@chwml.cm', 'Admin@CHWML2026!');
    await goToFirstAscp(page);

    const isValidated = await buttonVisible(page, /Rejeter/i);

    if (!isValidated) {
      // Fiche en Brouillon → cliquer trigger Valider, attendre le popup, puis confirmer
      await page.getByRole('button', { name: /Valider/i }).first().click();
      await page.waitForTimeout(400); // popup animation
      await page.getByRole('button', { name: /Valider/i }).last().click();
      await page.waitForTimeout(1000);
      await expect(page.getByText('✓ Validée').first()).toBeVisible();

      // Puis Rejeter
      await page.getByRole('button', { name: /Rejeter/i }).first().click();
      await page.waitForTimeout(400);
      await page.getByRole('button', { name: /Rejeter/i }).last().click();
      await page.waitForTimeout(1000);
      await expect(page.getByText('Brouillon').first()).toBeVisible();
    } else {
      // Déjà validée → Rejeter directement
      await page.getByRole('button', { name: /Rejeter/i }).first().click();
      await page.waitForTimeout(400);
      await page.getByRole('button', { name: /Rejeter/i }).last().click();
      await page.waitForTimeout(1000);
      await expect(page.getByText('Brouillon').first()).toBeVisible();
    }
  });

  test('PFR peut valider une fiche', async ({ page }) => {
    await loginAs(page, 'pfr@chwml.cm', 'PFR@CHWML2026!');
    await goToFirstAscp(page);
    const hasValider = await buttonVisible(page, /Valider/i);
    const hasRejeter = await buttonVisible(page, /Rejeter/i);
    expect(hasValider || hasRejeter).toBe(true);
  });
});

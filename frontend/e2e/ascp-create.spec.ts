import { test, expect } from '@playwright/test';
import { login } from './helpers';

test.describe('Sprint S2 — Formulaire de création ASCp', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('bouton Nouvel ASCp accessible depuis la liste', async ({ page }) => {
    await page.goto('/agents');
    // Le bouton a le texte exact "Nouvel ASCp" (conditionnel ADMIN_NATIONAL)
    const btn = page.getByText('Nouvel ASCp');
    await expect(btn).toBeVisible({ timeout: 5000 });
    await btn.click();
    await expect(page).toHaveURL(/\/agents\/new/);
  });

  test('affiche les 4 étapes du formulaire', async ({ page }) => {
    await page.goto('/agents/new');
    await expect(page.getByText('Identification')).toBeVisible();
    await expect(page.getByText('Localisation')).toBeVisible();
    await expect(page.getByText('Background')).toBeVisible();
    // "Statut" dans les steps (strict: true pour éviter le match sur "Statut matrimonial")
    await expect(page.getByText('Statut', { exact: true }).first()).toBeVisible();
  });

  test('validation requise sur Nom complet', async ({ page }) => {
    await page.goto('/agents/new');
    await page.getByRole('button', { name: /Suivant/i }).click();
    await expect(page.getByText(/nom complet est requis/i)).toBeVisible();
  });

  test('navigation entre étapes', async ({ page }) => {
    await page.goto('/agents/new');
    await page.fill('input[placeholder="NOM Prénom"]', 'ETOA Marie Claire');
    await page.getByRole('button', { name: /Suivant/i }).click();
    await expect(page.getByText(/Région de résidence/i)).toBeVisible();
    await page.getByRole('button', { name: /Précédent/i }).click();
    await expect(page.getByText(/Nom complet/i)).toBeVisible();
  });

  test('création complète d\'un ASCp avec région', async ({ page }) => {
    await page.goto('/agents/new');

    // Étape 1 : Identification
    await page.fill('input[placeholder="NOM Prénom"]', 'MBALLA Jean Pierre');
    await page.fill('input[placeholder="Prénom"]', 'Jean Pierre');

    await page.fill('input[placeholder="+237 6XX XXX XXX"]', '+237 677 001 001');
    await page.getByRole('button', { name: /Suivant/i }).click();

    // Étape 2 : Localisation — sélection région via input Ant Design
    await expect(page.getByText(/Région de résidence/i)).toBeVisible();
    // Ouvrir le dropdown et typer pour filtrer (plus fiable qu'un click sur option)
    await page.locator('[id*="adresse_region"]').first().click();
    await page.waitForTimeout(200);
    await page.keyboard.type('Centre');
    await page.waitForTimeout(300);
    await page.locator('.ant-select-item-option-content', { hasText: 'Centre' }).first().click({ force: true });

    await page.getByRole('button', { name: /Suivant/i }).click();

    // Étape 3 : Background — optionnel, on passe
    await expect(page.getByText(/Niveau d'éducation/i)).toBeVisible();
    await page.getByRole('button', { name: /Suivant/i }).click();

    // Étape 4 : Statut → Enregistrer
    await expect(page.getByText(/Statut fonctionnel/i)).toBeVisible();
    await page.getByRole('button', { name: /Enregistrer/i }).click();

    // Redirigé vers la fiche de détail
    await expect(page).toHaveURL(/\/agents\/[a-f0-9-]{36}/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'MBALLA Jean Pierre' })).toBeVisible();
  });
});

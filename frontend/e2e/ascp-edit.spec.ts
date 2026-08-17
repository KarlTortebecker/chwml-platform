import { test, expect } from '@playwright/test';
import { login } from './helpers';

test.describe('Sprint S3 — Formulaire d\'édition ASCp', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('bouton Modifier visible sur la fiche détail', async ({ page }) => {
    await page.goto('/agents');
    await page.waitForTimeout(1000);
    // Cliquer sur le premier nom d'ASCp dans la liste
    await page.locator('table tbody tr').first().click();
    await page.waitForURL(/\/agents\/[a-f0-9-]{36}$/);
    await expect(page.getByRole('button', { name: /Modifier/i })).toBeVisible();
  });

  test('formulaire d\'édition pré-rempli', async ({ page }) => {
    await page.goto('/agents');
    await page.waitForTimeout(1000);
    await page.locator('table tbody tr').first().click();
    const url = page.url();
    const id = url.split('/agents/')[1];

    await page.goto(`/agents/${id}/edit`);
    await page.waitForTimeout(1500);
    await expect(page.getByText(/Modifier la fiche ASCp/i)).toBeVisible();

    // Le champ nomComplet doit être pré-rempli
    const nomInput = page.locator('input[placeholder="NOM Prénom"]');
    await expect(nomInput).toBeVisible();
    const val = await nomInput.inputValue();
    expect(val.length).toBeGreaterThan(0);
  });

  test('modification puis sauvegarde', async ({ page }) => {
    await page.goto('/agents');
    await page.waitForTimeout(1000);
    await page.locator('table tbody tr').first().click();
    const url = page.url();
    const id = url.split('/agents/')[1];

    await page.goto(`/agents/${id}/edit`);
    await page.waitForTimeout(1500);

    // Modifier le téléphone (triple-click = click x3 pour tout sélectionner)
    const tel = page.locator('input[placeholder="+237 6XX XXX XXX"]').first();
    await tel.click({ clickCount: 3 });
    await tel.fill('+237 699 000 111');

    // Naviguer jusqu'à l'étape 4
    for (let i = 0; i < 3; i++) {
      await page.getByRole('button', { name: /Suivant/i }).click();
      await page.waitForTimeout(300);
    }

    await page.getByRole('button', { name: /Enregistrer les modifications/i }).click();
    // Redirigé vers la fiche détail
    await expect(page).toHaveURL(`http://localhost:5173/agents/${id}`, { timeout: 15_000 });
  });
});

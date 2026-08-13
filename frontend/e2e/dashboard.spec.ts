import { test, expect } from '@playwright/test';
import { login } from './helpers';

test.describe('Sprint S3 — Dashboard ventilation régionale', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  test('dashboard affiche les KPI (total, actifs, inactifs)', async ({ page }) => {
    await page.goto('/dashboard');
    // "Total ASCp" est le texte exact du KPI
    await expect(page.getByText('Total ASCp')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('ASCp Actifs')).toBeVisible();
    await expect(page.getByText('Inactifs / Suspendus')).toBeVisible();
  });

  test('section ventilation régionale présente', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByText('Répartition par région')).toBeVisible({ timeout: 10_000 });
  });
});

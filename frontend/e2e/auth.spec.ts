import { test, expect } from '@playwright/test';

test.describe('Authentification', () => {
  test('redirige /login si non authentifié', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });

  test('login valide → dashboard', async ({ page }) => {
    await page.goto('/login');
    // L'input email est type="text" (composant Ant Design custom)
    await page.fill('input[placeholder*="email"]', 'admin@chwml.cm');
    await page.fill('input[type="password"]', 'Admin@CHWML2026!');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 });
  });

  test('login invalide → reste sur /login', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[placeholder*="email"]', 'wrong@chwml.cm');
    await page.fill('input[type="password"]', 'badpassword');
    await page.click('button[type="submit"]');
    await page.waitForTimeout(2000);
    await expect(page).toHaveURL(/\/login/);
  });
});

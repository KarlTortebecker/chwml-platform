import { Page } from '@playwright/test';

export async function login(page: Page) {
  await page.goto('/login');
  // Ant Design input email est type="text" avec placeholder contenant "email"
  await page.fill('input[placeholder*="email"]', 'admin@chwml.cm');
  await page.fill('input[type="password"]', 'Admin@CHWML2026!');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 10_000 });
}

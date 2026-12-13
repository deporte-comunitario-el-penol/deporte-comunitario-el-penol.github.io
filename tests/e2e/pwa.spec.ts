import { expect, test } from '@playwright/test';

test.describe('US5: PWA', () => {
  test('manifest válido e íconos accesibles', async ({ page, request }) => {
    await page.goto('./');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBe('/inderpe-tournaments/manifest.webmanifest');
    const manifest = await (await request.get(href!)).json();
    expect(manifest).toMatchObject({ name: 'Torneos El Peñol', start_url: '/inderpe-tournaments/', display: 'standalone' });
    for (const icon of manifest.icons) {
      const res = await request.get(new URL(icon.src, new URL(href!, page.url())).href);
      expect(res.status()).toBe(200);
    }
  });

  test('el service worker se registra y la página visitada carga sin conexión con aviso', async ({ page, context }) => {
    await page.goto('torneos/torneo-veredal/');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload(); // queda controlada por el service worker y guardada en caché
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await expect(page.locator('[data-offline-banner]')).toBeHidden();

    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Torneo Veredal');
    await expect(page.locator('[data-offline-banner]')).toHaveText(/^Sin conexión · datos del 13 dic 2026/);
    await context.setOffline(false);
  });

  test('página Instalar con instrucciones para Android y iPhone', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('link', { name: 'Instalar' }).first().click();
    await expect(page.getByRole('heading', { name: 'Android (Chrome)' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'iPhone (Safari)' })).toBeVisible();
    await expect(page.getByText('Agregar a inicio')).toBeVisible();
  });
});

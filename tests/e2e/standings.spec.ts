import { expect, test } from '@playwright/test';

test.describe('US1: tabla de posiciones', () => {
  test('desde /torneos/ se llega a un torneo en ≤ 2 toques y se ve una tabla por grupo', async ({ page }) => {
    await page.goto('torneos/');
    await page.getByRole('link', { name: /Torneo Veredal/ }).click(); // 1 toque
    await expect(page).toHaveURL(/\/torneos\/torneo-veredal\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Torneo Veredal');

    const tables = page.getByRole('table');
    await expect(tables).toHaveCount(2);
    await expect(page.getByRole('heading', { name: 'Grupo A' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Grupo B' })).toBeVisible();

    // Fila del líder del Grupo A con sus valores
    const first = tables.first().getByRole('row').nth(1);
    await expect(first.getByRole('rowheader')).toHaveText('La Meseta');
    await expect(first).toContainText('+4');
  });

  test('columnas Equipo, PJ, DG y PTS visibles y sin scroll horizontal de página', async ({ page }) => {
    await page.goto('torneos/torneo-veredal/');
    const table = page.getByRole('table').first();
    for (const name of ['Equipo', 'PJ', 'DG', 'PTS']) {
      const header = table.getByRole('columnheader', { name, exact: true });
      await expect(header).toBeInViewport();
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('torneo sin grupos: una sola tabla sin título de grupo', async ({ page }) => {
    await page.goto('torneos/torneo-gremios/');
    await expect(page.getByRole('table')).toHaveCount(1);
    await expect(page.getByRole('heading', { name: /^Grupo/ })).toHaveCount(0);
  });

  test('torneo con datos anteriores muestra el aviso y su propia fecha', async ({ page }) => {
    await page.goto('torneos/torneo-nocturno/');
    await expect(page.getByRole('status')).toContainText('No pudimos actualizar este torneo');
    await expect(page.locator('footer time')).toHaveAttribute('datetime', '2026-12-11T09:00:00Z');
  });
});

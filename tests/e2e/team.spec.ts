import { expect, test } from '@playwright/test';

test.describe('US7: ficha de equipo', () => {
  test('desde la tabla: posición, partidos iguales a la programación, goleadores y tarjetas', async ({ page }) => {
    await page.goto('torneos/torneo-veredal/');
    await page.getByRole('table').first().getByRole('link', { name: 'La Meseta' }).click();
    await expect(page).toHaveURL(/\/torneos\/torneo-veredal\/equipos\/la-meseta\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('La Meseta');
    await expect(page.locator('[data-team-position]')).toContainText('1.º en la tabla');
    await expect(page.locator('[data-team-position]')).toContainText('Grupo A');

    // Mismos partidos que la programación filtrada por el equipo
    const own = await page.locator('[data-match]').evaluateAll((els) => els.map((e) => e.getAttribute('data-match')).sort());
    await page.goto('torneos/torneo-veredal/programacion/?equipo=la-meseta');
    const scheduled = await page
      .locator('[data-schedule] [data-match]:visible')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-match')).sort());
    expect(own).toEqual(scheduled);
    expect(own.length).toBeGreaterThan(0);

    await page.goto('torneos/torneo-veredal/equipos/la-meseta/');
    await expect(page.getByRole('list', { name: 'Goles' })).toContainText('Juan Pérez');
    await expect(page.locator('#tarjetas').locator('..')).toContainText('Amarilla');
  });

  test('los equipos enlazan a su ficha desde partidos y goleadores', async ({ page }) => {
    await page.goto('torneos/torneo-veredal/goleadores/');
    await page.getByRole('list', { name: 'Goles' }).getByRole('link', { name: 'Chiquinquirá' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chiquinquirá');
    await page.locator('[data-match]').getByRole('link', { name: 'La Meseta' }).first().click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('La Meseta');
    await page.getByRole('link', { name: '← Torneo Veredal' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Torneo Veredal');
  });
});

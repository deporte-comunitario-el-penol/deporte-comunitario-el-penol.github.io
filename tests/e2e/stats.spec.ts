import { expect, test } from '@playwright/test';

test.describe('US4: estadísticas individuales', () => {
  test('goleadores ordenados por goles con equipo', async ({ page }) => {
    await page.goto('torneos/torneo-veredal/');
    await page.getByRole('link', { name: 'Goleadores' }).click();
    const items = page.getByRole('list', { name: 'Goles' }).getByRole('listitem');
    await expect(items).toHaveCount(4);
    await expect(items.first()).toContainText('Juan Pérez');
    await expect(items.first()).toContainText('La Meseta');
    await expect(items.first()).toContainText('4');
  });

  test('valla menos vencida: arqueros por goles recibidos ascendente', async ({ page }) => {
    await page.goto('torneos/torneo-veredal/valla-menos-vencida/');
    const items = page.getByRole('list', { name: 'Goles recibidos' }).getByRole('listitem');
    await expect(items).toHaveText([/Carlos Ríos.*1/s, /Felipe Arango.*3/s]);
  });

  test('tarjetas por partido, distinguidas por texto además del color', async ({ page }) => {
    await page.goto('torneos/torneo-veredal/tarjetas/');
    await expect(page.getByRole('heading', { name: 'Por equipo' })).toBeVisible();
    const match = page.getByRole('article').filter({ hasText: 'Palmira vs La Meseta' });
    await expect(match).toContainText('Azul');
    await expect(match).toContainText('Roja');
    await expect(match).toContainText('Jugador sin registrar');
  });

  test('la nota de la tarjeta (sanción) se ve en Tarjetas y en la ficha del equipo', async ({
    page,
  }) => {
    await page.goto('torneos/torneo-veredal/tarjetas/');
    const notes = page.locator('[data-card-note]');
    await expect(notes).toHaveCount(1);
    await expect(notes).toHaveText('Nota: 6 FECHAS DE EXPULSION');
    await expect(page.getByRole('article').filter({ has: notes })).toContainText('Roja');
    await page.goto('torneos/torneo-veredal/equipos/palmira/');
    await expect(page.locator('[data-card-note]')).toHaveText('Nota: 6 FECHAS DE EXPULSION');
  });

  test('las pestañas solo muestran secciones con datos', async ({ page }) => {
    await page.goto('torneos/torneo-gremios/');
    const tabs = page.getByRole('navigation', { name: 'Secciones del torneo' }).getByRole('link');
    await expect(tabs).toHaveText(['Posiciones', 'Programación']);
    const res = await page.goto('torneos/torneo-gremios/goleadores/');
    expect(res?.status()).toBe(404);
  });
});

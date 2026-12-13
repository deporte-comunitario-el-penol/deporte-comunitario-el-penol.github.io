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
    await expect(match).toContainText('Pendiente de pago');
    await expect(match).toContainText('Nota: 2 fechas de sanción');
    const first = page.getByRole('article').filter({ hasText: 'La Meseta vs El Encano' });
    await expect(first.getByText('Pagada', { exact: true })).toBeVisible();
    await expect(page.getByText('1 tarjeta pendiente de pago')).toHaveCount(3);
  });

  test('las pestañas solo muestran secciones con datos', async ({ page }) => {
    await page.goto('torneos/torneo-gremios/');
    const tabs = page.getByRole('navigation', { name: 'Secciones del torneo' }).getByRole('link');
    await expect(tabs).toHaveText(['Posiciones', 'Programación']);
    const res = await page.goto('torneos/torneo-gremios/goleadores/');
    expect(res?.status()).toBe(404);
  });
});

import { expect, test } from '@playwright/test';

test.describe('US3: programación y resultados', () => {
  test('próximos primero y luego resultados, por fecha y fase', async ({ page }) => {
    await page.goto('torneos/torneo-veredal/');
    await page.getByRole('link', { name: 'Programación' }).click();
    await expect(page).toHaveURL(/\/programacion\/$/);
    const h2 = page.locator('main h2:visible');
    await expect(h2).toHaveText(['Próximos partidos', 'Resultados', 'Sin fecha']);
    await expect(page.getByRole('heading', { name: 'Domingo 13 de diciembre' })).toBeVisible();
    await expect(page.locator('main p', { hasText: 'Semifinal' }).first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Fecha por confirmar' })).toBeVisible();
  });

  test('el filtro por equipo muestra solo sus partidos y actualiza la URL', async ({ page }) => {
    await page.goto('torneos/torneo-veredal/programacion/');
    const cards = page.locator('[data-schedule] article:visible');
    await expect(cards).toHaveCount(8);
    await page.getByLabel('Filtrar por equipo').selectOption({ label: 'La Meseta' });
    await expect(page).toHaveURL(/\?equipo=la-meseta$/);
    await expect(cards).toHaveCount(3);
    for (const card of await cards.all()) await expect(card).toContainText('La Meseta');
    await expect(
      page.getByRole('status').filter({ hasText: 'partidos de La Meseta' }),
    ).toBeVisible();
    await page.getByLabel('Filtrar por equipo').selectOption('');
    await expect(cards).toHaveCount(8);
  });

  test('el filtro funciona al abrir la URL directamente', async ({ page }) => {
    await page.goto('torneos/torneo-veredal/programacion/?equipo=chiquinquira');
    await expect(page.getByLabel('Filtrar por equipo')).toHaveValue('chiquinquira');
    const cards = page.locator('[data-schedule] article:visible');
    await expect(cards).toHaveCount(3);
    for (const card of await cards.all()) await expect(card).toContainText('Chiquinquirá');
    // Grupos sin partidos visibles quedan ocultos
    await expect(page.getByRole('heading', { name: 'Fecha por confirmar' })).toBeHidden();
  });

  test('la cancha aparece en la tarjeta solo cuando Notion la tiene', async ({ page }) => {
    await page.goto('torneos/torneo-gremios/programacion/');
    const venues = page.locator('main article [data-venue]');
    await expect(venues).toHaveCount(4);
    expect(new Set(await venues.allTextContents())).toEqual(
      new Set(['Cancha 1', 'Cancha 2', 'Cancha 3']),
    );
    await page.goto('torneos/torneo-veredal/programacion/');
    await expect(page.locator('main article').first()).toBeVisible();
    await expect(page.locator('main article [data-venue]')).toHaveCount(0);
  });
});

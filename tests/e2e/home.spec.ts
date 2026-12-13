import { expect, test } from '@playwright/test';

// El "hoy" del snapshot de ejemplo es 2026-12-13 (contracts/snapshot.md, Fixture).
const at = (iso: string) => new Date(iso);

test.describe('US2: programación de hoy', () => {
  test('partidos de hoy agrupados por disciplina y torneo, ordenados por hora', async ({ page }) => {
    await page.clock.setFixedTime(at('2026-12-13T12:00:00-05:00'));
    await page.goto('./');
    await expect(page.getByText('Domingo 13 de diciembre')).toBeVisible();
    const today = page.locator('[data-today]');
    await expect(today.getByRole('heading', { name: 'Fútbol', exact: true })).toBeVisible();
    await expect(today.getByRole('heading', { name: 'Fútbol 7' })).toBeVisible();
    await expect(today.getByRole('heading', { name: 'Fútbol de salón' })).toBeHidden();

    const veredal = today.locator('section[data-group]', { has: page.getByRole('link', { name: 'Torneo Veredal' }) }).last();
    const cards = veredal.locator('article:visible');
    await expect(cards).toHaveCount(3);
    await expect(cards.nth(0)).toContainText('2:00 p. m.');
    await expect(cards.nth(1)).toContainText('4:00 p. m.');
    await expect(cards.nth(2)).toContainText('Hora por confirmar');
    await expect(page.getByText('No hay partidos programados para hoy')).toBeHidden();
  });

  test('"hoy" cambia en el cliente sin un nuevo build: sin partidos → próximos', async ({ page }) => {
    await page.clock.setFixedTime(at('2026-12-14T20:00:00-05:00'));
    await page.goto('./');
    await expect(page.getByText('Lunes 14 de diciembre')).toBeVisible();
    await expect(page.getByText('No hay partidos programados para hoy')).toBeVisible();
    const upcoming = page.locator('[data-upcoming] article:visible');
    await expect(upcoming).toHaveCount(1);
    await expect(upcoming.first()).toContainText('sáb 19 dic');
    await expect(upcoming.first()).toContainText('Torneo Gremios');
  });

  test('cerca de medianoche UTC sigue siendo el día de Bogotá', async ({ page }) => {
    await page.clock.setFixedTime(at('2026-12-14T03:30:00Z')); // 22:30 del 13 en Bogotá
    await page.goto('./');
    await expect(page.getByText('Domingo 13 de diciembre')).toBeVisible();
    await expect(page.locator('[data-today]')).toBeVisible();
  });

  test('sin partidos hoy ni próximos → aviso de que no hay próximos', async ({ page }) => {
    await page.clock.setFixedTime(at('2026-12-25T12:00:00-05:00'));
    await page.goto('./');
    await expect(page.getByText('No hay partidos programados para hoy')).toBeVisible();
    await expect(page.locator('[data-upcoming] article:visible')).toHaveCount(0);
    await expect(page.getByText('Aún no hay próximos partidos publicados.')).toBeVisible();
  });
});

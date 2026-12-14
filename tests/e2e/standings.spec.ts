import { expect, test } from '@playwright/test';

test.describe('US1: tabla de posiciones', () => {
  test('la dirección vieja /torneos/ lleva a la lista de torneos de la portada', async ({ page }) => {
    await page.goto('torneos/');
    await expect(page).toHaveURL(/\/#torneos$/);
    await expect(page.locator('#torneos').getByRole('link', { name: /Torneo Veredal/ })).toBeVisible();
  });

  test('el menú "Torneos" lleva a la sección de la portada', async ({ page }) => {
    await page.goto('torneos/torneo-veredal/');
    await page.getByRole('link', { name: 'Torneos', exact: true }).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(/\/#torneos$/);
    await expect(page.locator('#torneos')).toBeInViewport();
  });

  test('desde la portada se llega a un torneo en 1 toque y se ve una tabla por grupo', async ({ page }) => {
    await page.goto('./');
    const list = page.locator('#torneos');
    await expect(list.getByRole('heading', { level: 2, name: 'Torneos' })).toBeVisible();
    await expect(list.getByRole('heading', { level: 3, name: 'Fútbol', exact: true })).toBeVisible();
    await list.getByRole('link', { name: /Torneo Veredal/ }).click(); // 1 toque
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

  test('columnas en el orden de Notion; Equipo, PTS y PJ visibles y sin scroll horizontal de página', async ({ page }) => {
    await page.goto('torneos/torneo-veredal/');
    const table = page.getByRole('table').first();
    const headers = await table.getByRole('columnheader').allTextContents();
    expect(headers.map((h) => h.trim()).slice(1)).toEqual(['Equipo', 'PTS', 'PJ', 'PG', 'PE', 'PP', 'GF', 'GC', 'DG', 'JL']);
    for (const name of ['Equipo', 'PTS', 'PJ']) {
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

test.describe('Etapas del torneo', () => {
  test('una sola etapa se ve en el encabezado de todas las páginas del torneo', async ({ page }) => {
    for (const path of ['torneos/torneo-veredal/', 'torneos/torneo-veredal/programacion/', 'torneos/torneo-veredal/goleadores/']) {
      await page.goto(path);
      await expect(page.locator('main').getByText('Segunda Ronda', { exact: true })).toBeVisible();
    }
    // Torneo sin etapas: no muestra nada
    await page.goto('torneos/torneo-gremios/');
    await expect(page.getByText('Segunda Ronda')).toHaveCount(0);
  });

  test('dos divisiones en la misma página: cada tabla bajo el título de su etapa', async ({ page }) => {
    await page.goto('torneos/torneo-nocturno/');
    await expect(page.getByRole('heading', { level: 2, name: 'Torneo A' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Torneo B' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Torneo A · Grupo A' })).toContainText('Las Águilas');
    await expect(page.getByRole('table', { name: 'Torneo B · Grupo B' })).toContainText('Real Peñol');
  });
});

test.describe('Reglamento y pie de página', () => {
  test('botón "Descargar reglamento" en todas las pestañas del torneo que lo tiene', async ({ page }) => {
    for (const path of ['torneos/torneo-veredal/', 'torneos/torneo-veredal/programacion/', 'torneos/torneo-veredal/tarjetas/']) {
      await page.goto(path);
      const link = page.getByRole('link', { name: /Descargar reglamento/ });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute('href', '/media/fixture-reglamento.pdf');
      await expect(link).toHaveAttribute('download', 'Reglamento Torneo Veredal.pdf');
    }
    await page.goto('torneos/torneo-gremios/');
    await expect(page.getByRole('link', { name: /Descargar reglamento/ })).toHaveCount(0);
  });

  test('el pie no menciona Notion', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByText('Datos publicados por Deporte Comunitario El Peñol.', { exact: true })).toBeVisible();
    await expect(page.locator('footer')).not.toContainText('Notion');
  });
});

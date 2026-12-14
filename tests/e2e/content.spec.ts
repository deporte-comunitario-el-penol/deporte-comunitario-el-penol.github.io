import { expect, test } from '@playwright/test';

test.describe('US6: contenido libre de Notion', () => {
  test('portada: secciones en orden con anclas; patrocinadores en el pie de todas las páginas', async ({ page }) => {
    await page.goto('./');
    const headings = await page.locator('main section[id] > h2').allTextContents();
    expect(headings.map((h) => h.trim())).toEqual(['Torneos', 'Noticias', 'Inscripciones']);
    await expect(page.locator('#noticias')).toBeVisible();
    await expect(page.locator('#noticias img')).toHaveAttribute('alt', /.+/);

    // Enlace de Facebook con ícono, en otra pestaña
    const fb = page.locator('[data-link-card="facebook"]');
    await expect(fb).toContainText('Fuerza Deportiva El Peñol');
    await expect(fb).toHaveAttribute('target', '_blank');
    await expect(fb).toHaveAttribute('rel', /noopener/);

    for (const path of ['./', 'instalar/', 'torneos/torneo-veredal/goleadores/']) {
      await page.goto(path);
      await expect(page.locator('footer').getByRole('heading', { name: 'Patrocina' })).toBeVisible();
      await expect(page.locator('footer')).toContainText('INDERPE');
    }
  });

  test('el video solo carga el iframe al tocarlo', async ({ page }) => {
    await page.goto('./');
    const box = page.locator('#inscripciones [data-video]');
    await expect(box.locator('iframe')).toHaveCount(0);
    await box.getByRole('button', { name: /Reproducir video/ }).click();
    await expect(box.locator('iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/.+autoplay=1/);
  });

  test('torneo con bloque Información; sin scroll horizontal', async ({ page }) => {
    await page.goto('torneos/torneo-veredal/');
    await expect(page.getByRole('heading', { name: 'Información' })).toBeVisible();
    for (const path of ['./', 'torneos/torneo-veredal/']) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });
});

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import sample from '../fixtures/snapshot.sample.json' with { type: 'json' };

// SC-005 / SC-007: todas las rutas generadas con el fixture, a 360 px y 1280 px (proyectos de Playwright).
const SECTION_ROUTES: Record<string, string> = {
  schedule: 'programacion/',
  scorers: 'goleadores/',
  goalkeepers: 'valla-menos-vencida/',
  cards: 'tarjetas/',
};

const routes = [
  './',
  'instalar/',
  'no-existe/',
  ...sample.tournaments.flatMap((t) => [
    `torneos/${t.slug}/`,
    ...t.sections
      .filter((s) => s in SECTION_ROUTES)
      .map((s) => `torneos/${t.slug}/${SECTION_ROUTES[s]}`),
    ...t.teams.map((team) => `torneos/${t.slug}/equipos/${team.slug}/`),
  ]),
];

for (const scheme of ['light', 'dark'] as const)
  for (const route of routes) {
    test(`accesible y sin scroll horizontal (${scheme}): /${route.replace('./', '')}`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.clock.setFixedTime(new Date('2026-12-13T12:00:00-05:00'));
      await page.goto(route);
      await expect(page.locator('main')).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, 'scroll horizontal de página').toBeLessThanOrEqual(0);

      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const summary = violations.map(
        (v) =>
          `${v.id} (${v.impact}): ${v.nodes
            .map((n) => n.target.join(' '))
            .slice(0, 3)
            .join(' | ')}`,
      );
      expect(summary).toEqual([]);
    });
  }

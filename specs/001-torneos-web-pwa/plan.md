# Implementation Plan: Sitio de torneos Deporte Comunitario (PWA)

**Branch**: `001-torneos-web-pwa` | **Date**: 2026-12-10 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-torneos-web-pwa/spec.md`

## Summary

Sitio estático instalable (PWA), mobile-first y en español, que presenta la información de los
torneos de "Deporte Comunitario" publicada en Notion: programación de hoy, posiciones por grupo,
programación y resultados, goleadores, valla menos vencida, tarjetas, reglamento, ficha de
equipo, y el contenido libre de Notion (noticias, patrocinadores y cualquier sección o imagen
que agreguen). Torneos y secciones aparecen y desaparecen según Notion.

Enfoque técnico: en cada build (cada 30 min con GitHub Actions, o manual) un script **descubre**
torneos y bases de datos recorriendo la portada pública de Notion, **obtiene los valores** (incluidas
fórmulas como PTS) con la API oficial, los valida y transforma en un *snapshot* de dominio tipado,
y Astro genera HTML estático que se publica en GitHub Pages. Ver [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.x (strict) sobre Node.js 24 LTS

**Primary Dependencies**: Astro (salida estática), Tailwind CSS, `@notionhq/client`, Zod,
`@vite-pwa/astro` (Workbox), `sharp` (optimización de imágenes, ya incluido por Astro).
Dev: `tsx`, ESLint/Prettier (+ plugins de Astro), Vitest, Playwright, `@axe-core/playwright`
(justificadas en research D11–D12)

**Storage**: N/A en runtime. Snapshot JSON generado en build (`src/data/snapshot.json`) y publicado
(`/data/snapshot.json`) como respaldo del siguiente build

**Testing**: Vitest (capa de datos, con fixtures de Notion grabadas); Playwright (smoke responsive
a 360 px / 1280 px); Lighthouse manual

**Target Platform**: navegadores móviles modernos (Chrome Android, Safari iOS 16.4+) y de escritorio;
hosting GitHub Pages

**Project Type**: sitio web estático (PWA) + script de datos en build

**Performance Goals**: primera carga < 2 s en 4G de gama media (SC-002); Lighthouse móvil ≥ 90;
JS de cliente ≤ 100 KB comprimido por página

**Constraints**: costo 0; sin servidor; token solo en el CI; datos ≤ 60 min de retraso; funciona
sin conexión con los últimos datos; límite de la API de Notion de ~3 req/s

**Scale/Scope**: ~11 torneos activos, ~20 equipos y ~60 partidos por torneo, ~10 rutas tipo
(≈ 200 páginas generadas); cientos de visitantes por día del municipio

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumplimiento en este plan | Estado |
|---|---|---|
| I. Notion única fuente de verdad | Todo dato viene de Notion; solo lectura (integración con capacidad "Leer"); se usan las fórmulas de Notion (D1) y el orden de sus vistas (D4) | ✅ |
| II. Solo frontend, cero costo | HTML estático en GitHub Pages; datos en build; `NOTION_TOKEN` solo como secreto de Actions; nada sensible en el snapshot | ✅ |
| III. Mobile-first, accesible, español | Diseño desde 360 px, tablas adaptadas a móvil, es-CO / `America/Bogota`, objetivos Lighthouse y Playwright responsive | ✅ |
| IV. Instalable / multiplataforma | PWA con manifest, service worker y página `/instalar/`; sin APIs exclusivas del navegador (apto para Capacitor) | ✅ |
| V. Resiliencia | Capa de datos única → snapshot validado con Zod; errores aislados por torneo con respaldo del snapshot anterior; fallo total = no desplegar; marca de actualización en cada página | ✅ |
| VI. Simplicidad | Sin framework de UI en el cliente; dependencias mínimas y justificadas en research | ✅ |
| Restricciones técnicas | Astro + TS strict + Tailwind, `@notionhq/client`, Vitest, GitHub Pages/Actions, Node LTS | ⚠️ ver *Complexity Tracking* (endpoint público para descubrimiento) |
| Flujo SDD | spec.md y plan.md antes de código; pruebas de transformaciones; gates de CI | ✅ |

**Re-check post-diseño (Phase 1)**: sin nuevas desviaciones. El modelo de datos y los contratos
mantienen a la UI aislada de Notion (V) y solo publican las propiedades del mapeo; `Pagada` y `Nota` de tarjetas se publican por decisión
del administrador (FR-023, 2026-12-13).

## Project Structure

### Documentation (this feature)

```text
specs/001-torneos-web-pwa/
├── plan.md              # Este archivo
├── research.md          # Phase 0: hallazgos de Notion y decisiones D1–D13
├── data-model.md        # Phase 1: modelo de dominio
├── quickstart.md        # Phase 1: configuración y validación de punta a punta
├── contracts/
│   ├── routes.md        # Rutas públicas de la UI
│   ├── snapshot.md      # Contrato capa de datos ↔ UI
│   └── notion-mapping.md# Contrato con los administradores de Notion
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
scripts/
└── fetch-data.ts            # Punto de entrada del build de datos (CLI)

src/
├── lib/
│   ├── notion/              # Única capa que conoce Notion
│   │   ├── public-site.ts   #   descubrimiento vía sitio publicado (estructura, vistas, archivos)
│   │   ├── official.ts      #   cliente oficial con cola de 3 req/s y reintentos
│   │   ├── discover.ts      #   portada → disciplinas → torneos → ids de bases + orden de vistas
│   │   ├── classify.ts      #   tipo de base según propiedades
│   │   ├── mapping.ts       #   alias de propiedades → campos de dominio
│   │   ├── content.ts       #   bloques de Notion → ContentBlock (contenido libre)
│   │   └── media.ts         #   descarga y optimización de imágenes/PDF
│   ├── domain/
│   │   ├── schema.ts        #   esquemas Zod del snapshot (fuente normativa del contrato)
│   │   ├── build-tournament.ts # filas → Tournament (orden, grupos, referencias)
│   │   └── fallback.ts      #   fusión con el snapshot anterior por torneo
│   ├── format.ts            # fechas/horas es-CO, America/Bogota
│   ├── slug.ts
│   └── snapshot.ts          # carga del snapshot para las páginas
├── data/                    # snapshot.json generado (ignorado por git)
├── components/              # ContentBlocks (recursivo), VideoFacade, StandingsTable, MatchCard, MatchList, StatList, CardBadge, TournamentTabs, UpdatedAt, OfflineBanner…
├── layouts/BaseLayout.astro
├── scripts/                 # islas JS: today.ts, team-filter.ts, offline.ts
├── pages/                   # según contracts/routes.md
│   ├── index.astro
│   ├── instalar.astro
│   ├── 404.astro
│   └── torneos/
│       ├── index.astro
│       └── [torneo]/
│           ├── index.astro
│           ├── programacion.astro
│           ├── goleadores.astro
│           ├── valla-menos-vencida.astro
│           ├── tarjetas.astro
│           └── equipos/[equipo].astro
└── styles/global.css

public/                      # íconos PWA, media/ generada (ignorada por git)

tests/
├── fixtures/                # respuestas de Notion grabadas + snapshot de ejemplo
├── unit/                    # Vitest: mapping, classify, build-tournament, fallback, format, slug
└── e2e/                     # Playwright: smoke responsive

.github/workflows/
├── ci.yml                   # PRs: check, test, build con fixture
└── deploy.yml               # cron 30 min + manual + push a main: fetch → build → Pages; issue de avisos
```

**Structure Decision**: proyecto único. La frontera arquitectónica clave es `src/lib/notion/` (lo
único que conoce Notion) → `src/lib/domain/` (snapshot validado) → `src/pages` y `src/components`
(solo consumen el dominio). El script `scripts/fetch-data.ts` corre separado de `astro build` para
poder probar la UI con fixtures y para que un fallo de datos impida el despliegue.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Usar el endpoint del sitio publicado de Notion (no oficial) además de `@notionhq/client` | La API oficial no soporta vistas enlazadas: es la única forma de saber, sin configuración manual, qué bases de origen (en "Administración") corresponden a cada torneo de la portada pública, y en qué orden muestra Notion las tablas | Configuración manual torneo→ids: viola SC-008. Emparejar por nombre en "Administración": frágil e incluye torneos viejos. Base "Configuración" en Notion: cambia el flujo de los admins. Mitigado con respaldo del manifiesto anterior y `notion.overrides.json` (D1) |
| Playwright como dependencia de desarrollo adicional | Verificar automáticamente "sin scroll horizontal a 360 px" (SC-005/FR-017) | Revisión manual: no evita regresiones en cada cambio |

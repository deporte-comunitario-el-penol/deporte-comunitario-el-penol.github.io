---

description: "Task list for feature 001-torneos-web-pwa"
---

# Tasks: Sitio de torneos Deporte Comunitario (PWA)

**Input**: Design documents from `/specs/001-torneos-web-pwa/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: Incluidas. La constitución exige pruebas (Vitest con fixtures, sin red) para toda
transformación de datos de Notion, y el plan incluye pruebas smoke de Playwright para el
requisito responsive (SC-005/FR-017). Las pruebas de cada historia se escriben antes de su
implementación y deben fallar primero.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1–US7 de spec.md)
- Rutas relativas a la raíz del repositorio (proyecto único, ver plan.md)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Inicializar el proyecto Astro y las herramientas de calidad

- [X] T001 Inicializar el proyecto Astro (TypeScript strict, `output: 'static'`, `site` y `base: '/inderpe-tournaments/'`, `lang` es-CO) con versiones exactas fijadas en package.json y astro.config.mjs; `engines.node` = 24; agregar `.nvmrc`
- [X] T002 [P] Configurar Tailwind CSS (plugin de Vite) con tokens de color de marca, colores de tarjetas (amarilla/azul/roja) con contraste AA y tipografía base en src/styles/global.css
- [X] T003 [P] Configurar ESLint (incl. eslint-plugin-astro) y Prettier (incl. prettier-plugin-astro) en eslint.config.js y .prettierrc
- [X] T004 [P] Configurar Vitest (entorno node, alias `@/` → `src/`) en vitest.config.ts
- [X] T005 [P] Configurar Playwright (proyectos móvil 360×740 y escritorio 1280×800, servidor `astro preview` sobre el build con fixture) en playwright.config.ts
- [X] T006 Definir los scripts npm `dev`, `dev:fixture`, `fetch-data` (tsx scripts/fetch-data.ts), `build`, `preview`, `check` (astro check + eslint), `test`, `test:e2e` en package.json, y crear .env.example con `NOTION_TOKEN=`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Spike de verificación, capa de datos Notion → snapshot, layout base y despliegue

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Spike y fixtures

- [X] T007 Escribir el script de spike scripts/spike-survey.ts que, con `NOTION_TOKEN`, recorra los 11 torneos de la portada pública (endpoint del sitio publicado) y consulte cada data source con la API oficial; debe imprimir por torneo las bases encontradas, su tipo según contracts/notion-mapping.md y las propiedades con su tipo, y confirmar que el rollup `Goles` de Jugadores trae valor. Además, verificar que el endpoint público responde 200 desde Node con el User-Agent del proyecto, sin imitar a un navegador ni a curl; si no responde, documentar el resultado y activar el plan B de research D1 (research.md, pendientes 1, 3 y 5)
- [X] T008 Ejecutar el spike, guardar respuestas reales recortadas (portada, 1 torneo con grupos, 1 sin grupos, 1 con una propiedad faltante simulada) en tests/fixtures/notion/, y actualizar alias y hallazgos en specs/001-torneos-web-pwa/contracts/notion-mapping.md y research.md

### Dominio y utilidades

- [X] T009 [P] Definir los esquemas Zod del snapshot y exportar los tipos inferidos en src/lib/domain/schema.ts. Debe cubrir todas las entidades y campos de data-model.md, incluidos los campos restringidos `Tournament.status`, `Tournament.sections`, `Group.name`, `StandingRow.*` (enteros), `Team.cards`, `Match.kickoff`, `Match.status`, `Match.walkover`, `Player.goals`, `Player.goalsConceded`, `Card.type`, `SnapshotMeta.schemaVersion`, `Tournament.info`, `HomeContent.sections`, `ContentSection.kind`, `ContentSection.blocks` (≥ 1), `ContentSection.slug` (único en la página), `ContentSection.title` (anulable), la unión `ContentBlock`, `SnapshotMeta.issues` (severidad `error | warning`) y `Discipline.slug` como entidad abierta, no enumeración cerrada (FR-024), según la forma de contracts/snapshot.md
- [X] T010 [P] Escribir pruebas de slugs (tildes, emojis, espacios, colisiones con sufijo) en tests/unit/slug.test.ts e implementar src/lib/slug.ts (`Tournament.slug` y `Team.slug` de data-model.md; research D13)
- [X] T011 [P] Escribir pruebas de formato de fechas (es-CO, `America/Bogota`, "sáb 6 dic · 9:00 p. m.", hora nula → "Hora por confirmar") en tests/unit/format.test.ts e implementar src/lib/format.ts (FR-018)

### Capa Notion

- [X] T012 [P] Escribir pruebas de la normalización de registros (`value` y `value.value`; bloques, colecciones y vistas) con fixtures en tests/unit/public-site.test.ts e implementar el cliente del sitio publicado (loadPageChunk, queryCollection, syncRecordValues; normalización de registros `value.value`; reintentos con backoff; User-Agent identificable del proyecto) en src/lib/notion/public-site.ts
- [X] T013 [P] Implementar el cliente oficial con `@notionhq/client` (versión de API ≥ 2025-09-03, `dataSources.query` paginado por id de colección, cola de máx. 3 req/s, reintentos ante 429/5xx, token solo desde `process.env.NOTION_TOKEN` y nunca registrado en logs) en src/lib/notion/official.ts (research D2)
- [X] T014 [P] Escribir pruebas de clasificación de bases por propiedades presentes con fixtures en tests/unit/classify.test.ts e implementar src/lib/notion/classify.ts (contracts/notion-mapping.md, "Clasificación")
- [X] T015 [P] Escribir pruebas del mapeo de propiedades con alias, normalización de nombres (mayúsculas, tildes, emojis, espacios) y extracción de valores por tipo Notion (title, number, formula, rollup, checkbox, select, multi_select, relation, date), incluidas faltantes requeridas → error y opcionales → warning, en tests/unit/mapping.test.ts; implementar en src/lib/notion/mapping.ts y no leer nunca `Pagada` ni `Nota` (FR-023). Incluir en src/lib/notion/filters.ts (con tests/unit/filters.test.ts) la evaluación de filtros y orden de vistas por id de propiedad: `enum_contains`, `enum_is`, `checkbox_is`, `relation_contains`/`relation_does_not_contain` y negaciones; operador desconocido → ignorado con warning (research D4)
- [X] T016 Escribir pruebas del descubrimiento con fixtures (disciplinas desde los callouts de la primera `column_list`; torneos; ids de colecciones de las vistas enlazadas de la página y sus subpáginas; el `sort` de la primera vista "Tabla de posiciones" (no define grupos, research D4); PDF de reglamento; secciones de contenido libre de la portada delimitadas por encabezados de nivel 1, excluyendo "Programación de hoy" y la `column_list` de disciplinas; bloques no estructurales de cada torneo como contenido "Información") en tests/unit/discover.test.ts. Incluir casos de altas y bajas: torneo agregado, torneo quitado, disciplina nueva, disciplina vacía, grupo agregado, sección nueva en la portada. Implementar src/lib/notion/discover.ts, que devuelve un manifiesto tipado con los bloques crudos de cada sección (research D1, D4, D15; FR-024)
- [X] T017 [P] Escribir pruebas (con descarga simulada) del nombrado por hash, la deduplicación, la extensión según el tipo de archivo y la ruta local devuelta en tests/unit/media.test.ts, e implementar la descarga de archivos de Notion a public/media/ con nombre por hash de contenido y conversión de imágenes a WebP con ancho máximo usando sharp, devolviendo rutas locales, en src/lib/notion/media.ts (research D8)

### Ensamblado del snapshot

- [X] T018 Escribir pruebas del ensamblado base de un torneo en tests/unit/build-tournament.test.ts e implementarlo en src/lib/domain/build-tournament.ts. Debe cubrir equipos, la resolución de referencias entre filas (ids inexistentes → `null` + warning), el cálculo de `Tournament.sections` y de `Tournament.status` (`empty` cuando no hay equipos ni partidos), según data-model.md, "Reglas de validación transversales". Dejar puntos de extensión para posiciones, partidos, jugadores y tarjetas, que se implementan en US1, US2 y US4
- [X] T019 [P] Escribir pruebas del respaldo por torneo (error bloqueante → reutiliza el torneo del snapshot anterior con `Tournament.status = "stale"`; sin snapshot anterior → `empty` + issue; `SnapshotMeta.schemaVersion` distinta → no reutiliza; un torneo que ya no está en el descubrimiento actual NO se revive desde el snapshot anterior) en tests/unit/fallback.test.ts e implementar src/lib/domain/fallback.ts (research D10, D15, contracts/snapshot.md; FR-024)
- [X] T020 Implementar el orquestador scripts/fetch-data.ts con estos pasos:
  1. Cargar `.env`.
  2. Descargar el snapshot y el manifiesto anteriores desde `<site>/data/snapshot.json`; si no existen, continuar sin ellos.
  3. Descubrir; si el descubrimiento falla, usar el manifiesto anterior y registrar un issue.
  4. Consultar cada data source.
  5. Ensamblar y validar con Zod; aplicar el respaldo. Para los torneos `stale`, descargar del sitio publicado sus archivos `/media/` (reglamento, imágenes de `info`) y copiarlos a public/media/ (contracts/snapshot.md, compatibilidad).
  6. Escribir src/data/snapshot.json, public/data/snapshot.json y un reporte data-report.json.
  7. Salir con código ≠ 0 si no se obtuvo ningún torneo.

  El archivo opcional notion.overrides.json permite forzar ids.
- [X] T021 Crear el snapshot de ejemplo tests/fixtures/snapshot.sample.json (válido según src/lib/domain/schema.ts, con un torneo con grupos, uno sin grupos, uno `stale`, partidos de hoy, uno por W, uno sin hora, secciones de portada Noticias con texto, enlace e imagen, Patrocina en columnas y una sección genérica, y un torneo con bloque `info`) e implementar el cargador src/lib/snapshot.ts. El cargador lee src/data/snapshot.json, o el fixture cuando `SNAPSHOT=fixture`, lo valida y expone helpers (`getTournaments`, `getTournament(slug)`, `getTeam`)

### UI base y despliegue

- [X] T022 Crear src/layouts/BaseLayout.astro con `<html lang="es-CO">`, metadatos, encabezado, navegación inferior fija en móvil (Hoy · Torneos · Instalar) y superior en escritorio, áreas táctiles ≥ 44 px, y el componente src/components/UpdatedAt.astro, que muestra "Actualizado: …" desde `SnapshotMeta.generatedAt` o desde una fecha opcional que recibe (FR-003)
- [X] T023 [P] Crear la página "Página no encontrada" con enlace a la lista de torneos en src/pages/404.astro
- [X] T024 [P] Crear el workflow de CI .github/workflows/ci.yml para pull requests y push: npm ci, check, test, build con `SNAPSHOT=fixture` y test:e2e
- [X] T025 Crear el workflow de despliegue .github/workflows/deploy.yml. Disparadores: `schedule` cada 30 min, `workflow_dispatch` y push a `main`. Pasos: check y test; luego `fetch-data` con el secreto `NOTION_TOKEN`; luego build; luego upload-pages-artifact y deploy-pages, con permisos mínimos. Incluir un paso que mantenga activo el workflow programado (research D9)

**Checkpoint**: `npm run fetch-data` genera un snapshot válido con los 11 torneos y el sitio vacío se despliega en GitHub Pages

---

## Phase 3: User Story 1 - Consultar la tabla de posiciones (Priority: P1) 🎯 MVP

**Goal**: Lista de torneos por disciplina y tabla de posiciones por grupo idéntica a Notion

**Independent Test**: A 360 px, entrar a "Torneo Veredal" desde `/torneos/` y comparar cada fila de los Grupos A, B y C con Notion (quickstart escenario 1)

### Tests for User Story 1

- [X] T026 [P] [US1] Escribir pruebas de posiciones en tests/unit/standings.test.ts. Casos: una tabla por vista de posiciones con sus filtros (incl. `Torneo` en base compartida), `Group.name` desde el encabezado anterior → filtro de grupo → `null`, orden según el `sort` de la vista, orden por defecto `PTS ↓, GD ↓, GF ↓, GC ↓, JL ↑` cuando falta la vista, cálculo de `StandingRow.position`, y PTS no numérico → error bloqueante (data-model.md `StandingRow.*`)
- [X] T027 [P] [US1] Escribir la prueba e2e tests/e2e/standings.spec.ts: desde `/torneos/` llegar a un torneo en ≤ 2 toques; ver una tabla por grupo; sin scroll horizontal de página a 360 px; columnas en el orden de Notion; equipo, PTS y PJ visibles

### Implementation for User Story 1

- [X] T028 [US1] Implementar src/lib/domain/standings.ts (espejo de las vistas de posiciones según research D4; `Group.name` y `Team.group` de data-model.md, aplicación del `sort` de la vista sobre los valores oficiales de Notion, `StandingRow.position`) e integrarlo en src/lib/domain/build-tournament.ts (research D4; data-model.md `Group.standings`, `StandingRow.fairPlay` puede ser `null`)
- [X] T029 [P] [US1] Crear src/components/StandingsTable.astro: en móvil, columna de equipo fija con nombres largos recortados con puntos suspensivos (nombre completo en `title` y en la ficha del equipo, T065) y PTS y PJ visibles (orden de Notion: PTS, PJ, PG, PE, PP, GF, GC, DG, JL); el resto se desplaza dentro de la tabla. En escritorio, todas las columnas. `<table>` semántica con encabezados accesibles
- [X] T030 [P] [US1] Crear src/components/TournamentTabs.astro con pestañas solo para las secciones presentes en `Tournament.sections`, en el orden de contracts/routes.md (FR-010)
- [X] T031 [US1] Crear src/pages/torneos/index.astro con los torneos agrupados por disciplina (`disciplines` del snapshot) y tarjetas táctiles por torneo
- [X] T032 [US1] Crear src/pages/torneos/[torneo]/index.astro con `getStaticPaths` desde el snapshot. La página muestra la sección Posiciones con una tabla por grupo, `UpdatedAt` con `Tournament.updatedAt` (no la hora general), el aviso cuando `Tournament.status` es `stale` o `empty`, y "Aún no hay información publicada" en secciones vacías

**Checkpoint**: US1 funciona sola; ya es un MVP desplegable

---

## Phase 4: User Story 2 - Ver la programación de hoy (Priority: P1)

**Goal**: Portada con los partidos de hoy (hora Colombia) por disciplina y torneo, o los próximos

**Independent Test**: En un día con partidos, la portada muestra exactamente los partidos de esa fecha con sus horas; reabrir al día siguiente cambia "hoy" sin un nuevo build (quickstart escenario 2)

### Tests for User Story 2

- [X] T033 [P] [US2] Escribir pruebas de partidos en tests/unit/matches.test.ts. Casos: `Match.kickoff` desde la fecha de Notion con zona de Bogotá, `time = null` sin hora y `Match.kickoff = null` sin fecha; `Match.status` desde `Jugado`; `Match.homeGoals` y `Match.awayGoals` solo si se jugó; `Match.walkover` desde `Por W Equipo 1/2`; `Match.homeTeamId` y `Match.awayTeamId` nulos si falta la relación (data-model.md `Match`)
- [X] T034 [P] [US2] Escribir pruebas de la selección de "hoy" en tests/unit/today.test.ts: fecha actual en `America/Bogota` cerca de medianoche UTC; sin partidos hoy → los 10 próximos pendientes aunque estén a más de 14 días (receso); partidos sin fecha excluidos (FR-007, FR-008)
- [X] T035 [P] [US2] Escribir la prueba e2e tests/e2e/home.spec.ts con reloj simulado: partidos de hoy agrupados por disciplina y torneo, ordenados por hora; y mensaje "No hay partidos programados para hoy" más los próximos cuando corresponde

### Implementation for User Story 2

- [X] T036 [US2] Implementar src/lib/domain/matches.ts e integrarlo en src/lib/domain/build-tournament.ts (data-model.md `Match.*`)
- [X] T037 [P] [US2] Crear src/components/MatchCard.astro: hora o "Hora por confirmar", equipos ("Por definir" si son nulos), marcador si `played`, "W" si hay `walkover`, y fase
- [X] T038 [US2] Implementar la función pura de selección de "hoy" y próximos en src/scripts/today.ts. La isla del cliente lee las dos listas embebidas: partidos desde ayer hasta +14 días y los 10 próximos pendientes sin límite de fecha, y muestra u oculta las tarjetas renderizadas por el servidor, sin framework (research D6)
- [X] T039 [US2] Crear src/pages/index.astro: programación de hoy por disciplina y torneo con MatchCard, con las dos listas embebidas para la isla `today.ts` (research D6); sin JS muestra los partidos de la fecha del build. Incluir accesos a `/torneos/`

**Checkpoint**: US1 y US2 funcionan de forma independiente

---

## Phase 5: User Story 3 - Programación y resultados de un torneo (Priority: P2)

**Goal**: Partidos próximos y jugados por fecha y fase, con filtro por equipo

**Independent Test**: En un torneo, filtrar por un equipo muestra todos sus partidos y ningún otro (quickstart, US3)

### Tests for User Story 3

- [X] T040 [P] [US3] Escribir pruebas de agrupación (próximos primero y luego resultados; por fecha y por `Match.phase`; "Fecha por confirmar" al final) en tests/unit/schedule.test.ts
- [X] T041 [P] [US3] Escribir la prueba e2e tests/e2e/schedule.spec.ts: el filtro `?equipo=` muestra solo los partidos de ese equipo y funciona al abrir la URL directamente

### Implementation for User Story 3

- [X] T042 [US3] Implementar las funciones de agrupación de la programación en src/lib/domain/schedule.ts
- [X] T043 [P] [US3] Crear src/components/MatchList.astro con encabezados de fecha y fase y MatchCard por partido
- [X] T044 [P] [US3] Implementar la isla de filtro por equipo, sincronizada con `?equipo=` y accesible (select etiquetado), en src/scripts/team-filter.ts
- [X] T045 [US3] Crear src/pages/torneos/[torneo]/programacion.astro, generada solo si `schedule` está en `Tournament.sections`

**Checkpoint**: US3 funciona sola sobre la base

---

## Phase 6: User Story 4 - Estadísticas individuales (Priority: P2)

**Goal**: Goleadores, valla menos vencida y tarjetas por torneo

**Independent Test**: El top 10 de "Goleadores" de un torneo coincide con Notion (quickstart, US4)

### Tests for User Story 4

- [X] T046 [P] [US4] Escribir pruebas de jugadores y tarjetas en tests/unit/players-cards.test.ts:
  - goleadores: `Player.goals > 0`, orden descendente y empates por nombre;
  - valla: solo `Player.isGoalkeeper`, orden ascendente por `Player.goalsConceded`;
  - `Card.type` desde el select con alias de texto;
  - tarjetas ordenadas por fecha del partido, más reciente primero;
  - `Pagada` ausente del resultado (data-model.md `Player`, `Card`; FR-023).

### Implementation for User Story 4

- [X] T047 [US4] Implementar src/lib/domain/players.ts y src/lib/domain/cards.ts según data-model.md: `Player.teamId` (anulable), `Player.isGoalkeeper`, `Player.goals`, `Player.goalsConceded`, `Card.type`, `Card.playerId`/`Card.teamId`/`Card.matchId` (anulables) y `Team.cards` desde los conteos opcionales (0 si faltan); e integrarlos en src/lib/domain/build-tournament.ts
- [X] T048 [P] [US4] Crear src/components/StatList.astro (lista ordenada con posición, nombre, equipo y valor) y src/components/CardBadge.astro, que distingue el tipo de tarjeta por color y por texto (FR-014)
- [X] T049 [US4] Crear src/pages/torneos/[torneo]/goleadores.astro, valla-menos-vencida.astro y tarjetas.astro, cada una generada solo si su sección existe (FR-010, FR-013)

**Checkpoint**: US4 funciona sola sobre la base

---

## Phase 7: User Story 5 - Instalar la app en el celular (Priority: P2)

**Goal**: PWA instalable en Android e iOS que funciona sin conexión

**Independent Test**: Instalar en Android y iPhone, activar modo avión y abrir (quickstart escenario 5)

### Tests for User Story 5

- [X] T050 [P] [US5] Escribir la prueba e2e tests/e2e/pwa.spec.ts: el manifest es válido (nombre, íconos maskable, `start_url` con base path), el service worker se registra, y la portada visitada carga en modo offline con el aviso "Sin conexión"

### Implementation for User Story 5

- [X] T051 [US5] Crear el service worker public/sw.js y el manifest public/manifest.webmanifest (en español, theme color), con precache del app shell, network-first para HTML con fallback a caché y cache-first para assets con hash, y registrarlo desde src/layouts/BaseLayout.astro (research D7)
- [X] T052 [P] [US5] Generar los íconos PWA (192, 512, maskable, apple-touch-icon) en public/icons/ y enlazarlos en src/layouts/BaseLayout.astro
- [X] T053 [P] [US5] Implementar la isla del aviso "Sin conexión · datos del <fecha>" en src/scripts/offline.ts y src/components/OfflineBanner.astro (FR-020)
- [X] T054 [US5] Crear src/pages/instalar.astro con instrucciones paso a paso para Android (Chrome) y iPhone (Safari: Compartir → Agregar a inicio), y botón de instalación cuando el navegador lo ofrezca (FR-019)

**Checkpoint**: US5 funciona sobre la base

---

## Phase 8: User Story 6 - Noticias, patrocinadores y contenido libre (Priority: P3)

**Goal**: Todo el contenido libre de Notion (secciones de la portada, información del torneo,
reglamento) se publica tal cual, incluidas imágenes y secciones nuevas

**Independent Test**: Agregar una imagen y un párrafo bajo "Noticias" en Notion, forzar la
actualización y verlos en la portada en el mismo orden; quitarlos y ver que desaparecen

### Tests for User Story 6

- [X] T055 [P] [US6] Escribir pruebas de conversión de bloques de Notion a `ContentBlock` con fixtures en tests/unit/content.test.ts. Cubrir cada tipo soportado de contracts/notion-mapping.md, "Bloques de contenido soportados": RichText con formato y enlaces, listas anidadas, columnas, imagen con `alt` derivado (pie de foto → título de sección → "Imagen"), video de YouTube o Facebook con `embedUrl` y otro proveedor sin él, y archivo. También: bloque no soportado con URL → `link`, sin URL → omitido con warning; sección sin bloques → no se publica; `ContentSection.kind` por título (data-model.md `ContentSection`, `ContentBlock`; FR-025, FR-026)
- [X] T056 [P] [US6] Escribir la prueba e2e tests/e2e/content.spec.ts sobre el fixture: la portada muestra las secciones en orden con sus anclas, las imágenes con `alt`, el video como miniatura que solo carga el iframe al tocarla, y en un torneo el bloque "Información"; sin scroll horizontal a 360 px

### Implementation for User Story 6

- [X] T057 [US6] Implementar src/lib/notion/content.ts: bloques de Notion → `ContentBlock[]`, con imágenes y archivos descargados vía src/lib/notion/media.ts (research D14)
- [X] T058 [US6] Integrar en scripts/fetch-data.ts la conversión de `HomeContent.sections` y `Tournament.info`, y la descarga del PDF de reglamento (`Tournament.regulationUrl`; **hecha**, vía `OfficialClient.fileUrl`); añadir `regulation` a `Tournament.sections` cuando exista
- [X] T059 [P] [US6] Crear el componente recursivo src/components/ContentBlocks.astro, que renderiza cada `ContentBlock` con estilos del sitio (columnas apiladas en móvil, imágenes responsive con `width` y `height`, enlaces externos con `rel="noopener"`), y src/components/VideoFacade.astro (miniatura y botón; el iframe se carga al tocar) (FR-025)
- [X] T060 [P] [US6] Añadir en src/components/TournamentHeader.astro el botón "Descargar reglamento" (PDF de /media/, visible en todas las pestañas del torneo) cuando `Tournament.regulationUrl` no sea nulo (FR-015)
- [X] T061 [US6] Renderizar en src/pages/index.astro las `HomeContent.sections` en su orden con ContentBlocks (las de `kind = "sponsors"` van como fila de logos en el pie de todas las páginas, src/components/content/Sponsors.astro) y anclas `#{slug}`, y en src/pages/torneos/[torneo]/index.astro el bloque "Información" desde `Tournament.info` cuando no sea nulo

**Checkpoint**: US6 funciona sobre la base; cambios de contenido en Notion se reflejan sin tocar el sitio

---

## Phase 9: User Story 7 - Ficha de equipo (Priority: P3)

**Goal**: Ficha por equipo con posición, partidos, goleadores y tarjetas en el torneo

**Independent Test**: Tocar un equipo en la tabla y comparar sus partidos con la programación del torneo

### Tests for User Story 7

- [X] T062 [P] [US7] Escribir pruebas de la vista de equipo (posición y grupo; partidos jugados y pendientes; jugadores con goles; tarjetas del equipo) en tests/unit/team-view.test.ts

### Implementation for User Story 7

- [X] T063 [US7] Implementar el selector de la vista de equipo en src/lib/domain/team-view.ts
- [X] T064 [US7] Crear src/pages/torneos/[torneo]/equipos/[equipo].astro con posición, grupo, MatchList de sus partidos, goleadores (StatList) y tarjetas (CardBadge) (FR-016)
- [X] T065 [US7] Enlazar los nombres de equipo a su ficha en src/components/StandingsTable.astro, src/components/MatchCard.astro y src/components/StatList.astro

**Checkpoint**: Todas las historias funcionan

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: Avisos a administradores, rendimiento, accesibilidad, seguridad y documentación

- [ ] T066 Añadir a .github/workflows/deploy.yml un paso que lea data-report.json y cree o actualice con `gh` el issue "⚠️ Problemas de datos en Notion" con el detalle por torneo, y lo cierre cuando no haya errores (research D10)
- [X] T067 [P] Añadir una prueba e2e en tests/e2e/a11y.spec.ts que recorra **todas** las rutas generadas con el fixture (portada, torneos, cada sección, ficha de equipo, instalar, 404) y verifique accesibilidad con @axe-core/playwright y ausencia de scroll horizontal a 360 px y 1280 px (SC-005, SC-007)
- [X] T068 [P] Medir con Lighthouse móvil la portada y una página de torneo, y ajustar hasta Performance ≥ 90, Accessibility ≥ 90 y JS de cliente ≤ 100 KB comprimido por página; registrar los resultados en specs/001-torneos-web-pwa/quickstart.md
- [ ] T069 [P] Verificar que el token no aparece en dist/, public/data/snapshot.json ni en los logs del workflow; añadir el chequeo como paso de deploy.yml con grep sobre dist/ (constitución II)
- [X] T070 [P] Actualizar CLAUDE.md con los comandos reales (dev, dev:fixture, fetch-data, check, test, una sola prueba con `npx vitest run tests/unit/<archivo>`, test:e2e) y escribir README.md con la descripción y la operación para administradores
- [X] T071 [P] Añadir al reporte de datos (data-report.json) y al issue de avisos los bloques no soportados y los cambios de altas/bajas detectados frente al snapshot anterior (torneos agregados o quitados), en scripts/fetch-data.ts (FR-024, FR-026)
- [X] T072 Ejecutar la validación completa de specs/001-torneos-web-pwa/quickstart.md (escenarios 1–7) contra el sitio publicado y documentar los resultados

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias
- **Foundational (Phase 2)**: depende de Setup; BLOQUEA todas las historias. T007 → T008 (fixtures) antes de T014–T016 y T018
- **User Stories (Phase 3–9)**: dependen de Foundational; pueden ir en paralelo o en orden P1 → P3
- **Polish (Phase 10)**: después de las historias deseadas

### User Story Dependencies

- **US1 (P1)**: solo de Foundational
- **US2 (P1)**: solo de Foundational
- **US3 (P2)**: reutiliza `matches.ts` y `MatchCard` de US2 (T036, T037); si US3 va antes que US2, debe adelantarse T036/T037
- **US4 (P2)**: solo de Foundational
- **US5 (P2)**: solo de Foundational (T051 modifica astro.config.mjs)
- **US6 (P3)**: solo de Foundational (T060 y T061 tocan archivos de US1/US2; si aún no existen, se crean mínimos o se omite esa parte)
- **US7 (P3)**: depende de US1 (posiciones), US3/US2 (partidos) y US4 (jugadores y tarjetas)

### Within Each User Story

- Las pruebas se escriben y fallan antes de implementar
- Dominio (src/lib/domain) → componentes → páginas
- Commit al terminar cada tarea o grupo lógico

### Parallel Opportunities

- Setup: T002–T005 en paralelo
- Foundational: T009–T015 y T017 en paralelo (archivos distintos); T023–T024 en paralelo
- Con Foundational terminado: US1, US2, US4 y US5 en paralelo
- Dentro de cada historia: todas las pruebas [P] juntas, y los componentes [P] juntos

---

## Parallel Example: User Story 1

```bash
# Pruebas de US1 en paralelo:
Task: "Pruebas de posiciones en tests/unit/standings.test.ts"
Task: "Prueba e2e en tests/e2e/standings.spec.ts"

# Componentes de US1 en paralelo (tras T028):
Task: "StandingsTable en src/components/StandingsTable.astro"
Task: "TournamentTabs en src/components/TournamentTabs.astro"
```

## Parallel Example: User Story 2

```bash
Task: "Pruebas de partidos en tests/unit/matches.test.ts"
Task: "Pruebas de 'hoy' en tests/unit/today.test.ts"
Task: "Prueba e2e en tests/e2e/home.spec.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Phase 1: Setup
2. Phase 2: Foundational (spike con datos reales primero: T007–T008)
3. Phase 3: US1, posiciones
4. **STOP and VALIDATE**: comparar 3 torneos con Notion (SC-003) y desplegar

### Incremental Delivery

1. Setup + Foundational → pipeline de datos y despliegue listos
2. US1 → desplegar (MVP: posiciones)
3. US2 → desplegar (portada con partidos de hoy)
4. US3 + US4 → desplegar (torneo completo)
5. US5 → desplegar (instalable)
6. US6 + US7 → desplegar
7. Polish

---

## Notes

- [P] = archivos distintos, sin dependencias pendientes
- Las referencias de campos con restricciones citan data-model.md como fuente canónica
- Las pruebas nunca usan red: solo fixtures de tests/fixtures/
- No exponer `NOTION_TOKEN` en código, logs ni snapshot

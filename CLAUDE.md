# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es este proyecto

Frontend (PWA) que muestra de forma más cómoda los torneos deportivos comunitarios de El Peñol
publicados en Notion ("Deporte Comunitario":
https://coconut-taste-bfe.notion.site/Deporte-Comunitario-7d61d80c9ee84bd4b7c3c0026115501a).
Notion es la única fuente de verdad; la app es de solo lectura. Usuario y documentación en
español; identificadores de código en inglés.

Los principios no negociables están en `.specify/memory/constitution.md`: léelos antes de
planear o implementar cualquier cosa.

## Metodología: Spec-Driven Development con GitHub Spec Kit

- Flujo por feature: `/speckit-specify` → `/speckit-clarify` (opcional) → `/speckit-plan` →
  `/speckit-tasks` → `/speckit-analyze` (opcional) → `/speckit-implement`.
- Artefactos de cada feature en `specs/<NNN-nombre>/` (spec.md, plan.md, tasks.md, etc.).
- No implementar código sin `spec.md` y `plan.md` de la feature.
- Las skills de Spec Kit viven en `.claude/skills/speckit-*`; scripts y plantillas en `.specify/`
  (no editar las plantillas a mano).

## Comandos

- `npm run fetch-data`: lee Notion y genera `src/data/snapshot.json` (requiere `NOTION_TOKEN` en `.env`).
- `npm run dev` / `npm run dev:fixture`: servidor local con datos reales / con
  `tests/fixtures/snapshot.sample.json` (no requiere token).
- `npm run check` (astro check + ESLint), `npm test` (Vitest), `npx vitest run tests/unit/x.test.ts`
  para una sola prueba, `npm run test:e2e` (Playwright sobre `build:fixture`).

## Arquitectura decidida

- **Sitio estático** (Astro + TypeScript strict + Tailwind), publicado en GitHub Pages.
- **Datos en tiempo de build, en dos pasos** (`scripts/fetch-data.ts`, corre antes de `astro build`
  en un GitHub Action lanzado cada 30 min por cron-job.org vía `workflow_dispatch`, y manual):
  1. *Descubrimiento* con el endpoint del sitio publicado (`coconut-taste-bfe.notion.site/api/v3`,
     sin token): portada → disciplinas → torneos → ids de las bases de origen y orden de las vistas.
  2. *Valores* con la API oficial (`@notionhq/client`, secreto `NOTION_TOKEN`), porque solo ella
     devuelve fórmulas/rollups calculados. La API oficial no soporta vistas enlazadas; por eso
     existe el paso 1. El id de colección del sitio publicado es el **id del data source**
     (`POST /v1/data_sources/{id}/query`, API `2025-09-03`+), no el id de la base.
  El navegador nunca habla con Notion (además, Notion no permite CORS).
- Las páginas públicas de torneo solo tienen **vistas enlazadas**; las bases de origen viven en
  otra página raíz, "Administración Deporte Comunitario". La integración debe compartirse con
  ambas páginas.
- Las URLs de archivos de Notion caducan: imágenes y PDF se descargan en build a `public/media/`.
- **Nada del contenido es fijo**: torneos, disciplinas, grupos y secciones aparecen/desaparecen
  según Notion; las secciones de la portada (Noticias, Patrocina, u otras nuevas) y el contenido
  propio de cada torneo se renderizan como bloques genéricos (`ContentBlock`). Nunca codificar en
  la UI qué torneos o qué contenido existen. El respaldo del snapshot anterior jamás revive un
  torneo quitado de la portada.
- **Capa de datos única**: Notion → validación de esquema → modelo de dominio tipado. La UI
  nunca consume estructuras crudas de Notion. Un torneo con datos inválidos no debe tumbar el
  build de los demás.
- Usar los valores de fórmulas/rollups que ya calcula Notion (PTS, PJ, GD…) en vez de
  recalcularlos.

## Modelo de datos en Notion (observado)

- Portada: Noticias, "Programación de hoy" por disciplina (Fútbol, Fútbol de salón, Fútbol 7,
  Fútbol 8), Patrocina, y una subpágina por torneo.
- Cada torneo tiene sus propias bases de datos (no hay una base global): Equipos (con
  fórmulas de tabla de posiciones y `Grupo`), Programación (partidos: Equipo 1/2, goles,
  `Jugado`, `Por W`, fecha, `Fase del torneo`), Jugadores (goles, `Es arquero`), Tarjetas por
  partido, y vistas enlazadas (Tabla de posiciones por grupo, Goleadores, Valla menos vencida,
  Tarjetas). Puede haber reglamento en PDF.
- Los nombres de las bases y propiedades varían entre torneos (p. ej. "V001 Programación
  Veredal Fútbol"); el mapeo debe tolerarlo.

# Quickstart: validar el sitio de torneos

Guía para configurar y comprobar de punta a punta que la feature funciona. Los comandos `npm`
existirán tras la implementación (ver `tasks.md`).

## 1. Prerrequisitos (una sola vez)

1. **Conexión interna de Notion** (antes "integración"; requiere ser *Workspace Owner*):
   1. Ir a https://app.notion.com/developers/connections (con el espacio correcto seleccionado)
      → pestaña *Developer connections* → **New connection** → nombre "Sitio Torneos",
      *Authentication method*: **API token** → *Create connection*.
   2. Pestaña *Configuration*: dejar solo **Read content** (sin update/insert ni información de
      usuarios).
   3. Pestaña *Configuration*: *Show* y copiar el API token.
   4. Pestaña *Content access* → *Edit access* → seleccionar **"Deporte Comunitario"** y
      **"Administración Deporte Comunitario"** (allí viven las bases de origen). Alternativa: en
      cada página `•••` → *Connections* → *+ Add connection*.
2. **GitHub**: repo público `inderpe-tournaments`; en *Settings → Secrets and variables →
   Actions* crear el secreto `NOTION_TOKEN` con el valor copiado; en *Settings → Pages* elegir
   *Source: GitHub Actions*.
3. **Local**: Node.js 24 LTS. Crear `.env` (ignorado por git) con `NOTION_TOKEN=ntn_…`.

## 2. Ejecutar localmente

```bash
npm install
npm run fetch-data      # Notion → src/data/snapshot.json + public/media/ (+ reporte de validación)
npm run dev             # http://localhost:4321/
npm run dev:fixture     # igual, pero con el snapshot de fixtures (sin token ni red)
```

## 3. Verificaciones automáticas

```bash
npm run check           # typecheck (astro check) + lint
npm test                # Vitest: mapeo y transformaciones con fixtures
npm run test:e2e        # Playwright: rutas clave a 360 px y 1280 px sobre fixtures
npm run build           # build completo (requiere snapshot)
```

Esperado: todo en verde; `npm test` cubre los casos de [notion-mapping](./contracts/notion-mapping.md)
(propiedad faltante → warning/error, W, partido sin hora, empates).

## 4. Escenarios manuales de aceptación

| # | Escenario | Resultado esperado |
|---|---|---|
| 1 | Abrir `/torneos/torneo-veredal/` en un celular (o DevTools a 360 px) | Tablas de Grupos A, B y C idénticas a Notion; sin scroll horizontal de página (US1, SC-003, SC-005) |
| 2 | Abrir `/` un día con partidos | Partidos de hoy por disciplina y hora (US2) |
| 3 | Cambiar el resultado de un partido en Notion y lanzar *Actions → Deploy → Run workflow* | El cambio se ve en < 5 min (SC-004) |
| 4 | Datos inválidos: se verifica con el fixture de "propiedad faltante" (`npm test`, T008/T019). En producción, solo con un cambio reversible y avisado a los administradores (p. ej. renombrar `JL`, que es opcional, durante una ejecución manual) | Con el fixture: el torneo queda `stale` y los demás se publican. En producción: aparece el warning en el issue "⚠️ Problemas de datos en Notion" y el sitio sigue normal (FR-005, D10) |
| 5 | Instalar en Android (Chrome) e iPhone (Safari, siguiendo `/instalar/`), poner modo avión y abrir | Abre con los últimos datos y el aviso "Sin conexión" (US5, SC-006) |
| 6 | Lighthouse móvil sobre `/` y una página de torneo | Performance y Accessibility ≥ 90 (constitución III) |
| 7 | Buscar el token en el sitio publicado y en los logs del workflow | No aparece (constitución II) |

## 5. Operación

- **Actualización automática**: cada 30 min, lanzada por la tarea "Actualizar sitio Deporte
  Comunitario" de cron-job.org (su historial muestra cada ejecución). **Manual**: *Actions →
  Desplegar → Run workflow*. El token de esa tarea vence el 2027-12-15: renovarlo antes y, de paso,
  subir el encabezado `X-GitHub-Api-Version` a `2026-03-10`.
- **Si algo falla en Notion**: revisar el issue "⚠️ Problemas de datos en Notion"; el detalle indica
  torneo y propiedad.

## 6. Resultados de la validación (2026-12-13, sitio publicado)

Sitio: https://deporte-comunitario-el-penol.github.io/ — 11 torneos, 193 páginas.

| # | Resultado |
|---|---|
| 1 | ✅ Tablas por grupo y etapa como en Notion. Sin scroll horizontal de página en las 193 páginas a 360 px y 1280 px |
| 2 | ✅ Programación de hoy por disciplina y hora; sin partidos hoy → próximos (también cubierto por e2e con reloj fijo) |
| 3 | ⚠️ Cada publicación tarda entre 1,5 y 7 min (lectura de Notion + build + despliegue), así que *Run workflow* cumple SC-004 la mayoría de las veces. El cron de GitHub resultó poco confiable; desde 2026-12-14 la actualización cada 30 min la lanza cron-job.org (research D9) |
| 4 | ✅ Con fixtures (`npm test`): el torneo inválido queda `stale` y los demás se publican. Los errores y avisos abren o actualizan el issue "⚠️ Problemas de datos en Notion", que se cierra solo cuando ya no hay problemas |
| 5 | ⏳ Manual en un teléfono real (no automatizable aquí). El service worker y el aviso "Sin conexión" se prueban en `tests/e2e/pwa.spec.ts` |
| 6 | ✅ Lighthouse móvil: portada Performance 100 · Accessibility 100 (FCP/LCP 0,9 s); torneo Campo Pueblo Performance 93 · Accessibility 100 (LCP 0,9 s). JS de cliente ≈ 2 KB comprimido por página. Una primera medición en frío dio 63 en la portada por un TTFB de 4,3 s de GitHub Pages (caché del CDN vacía), no por la página |
| 7 | ✅ El token no aparece en ninguno de los 201 recursos de texto del sitio publicado (HTML, JS, JSON, manifest, SW) ni en el log del último despliegue |

Accesibilidad (axe, WCAG 2.1 AA): `tests/e2e/a11y.spec.ts` recorre todas las rutas del fixture en
modo claro y oscuro (92 pruebas en verde). Sobre los datos reales se encontró y corrigió un único
problema: el texto "(PDF)" del botón de reglamento tenía contraste insuficiente.

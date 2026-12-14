# Research: Sitio de torneos Deporte Comunitario (PWA)

**Feature**: `001-torneos-web-pwa` | **Fecha**: 2026-12-10

Hallazgos obtenidos inspeccionando el sitio publicado de Notion (2026-12-09/10) y decisiones
técnicas derivadas. Los puntos marcados **[VERIFICAR EN SPIKE]** dependen de la API oficial con
un token real y se validan en la primera tarea de implementación.

## Hallazgos sobre la estructura en Notion

1. **Dos árboles de páginas.**
   - *Deporte Comunitario* (`7d61d80c…`, pública): portada, una página por torneo con **vistas
     enlazadas** (Tabla de posiciones por grupo, Goleadores, Valla menos vencida, Tarjetas,
     Programación y Resultados) y el reglamento en PDF.
   - *Administración Deporte Comunitario* (`df82e17b…`, raíz del espacio, NO es hija de la
     pública): contiene una página por torneo (p. ej. "V001 26/10/26 Torneo Veredal Fútbol") con
     las **bases de datos de origen**. También contiene torneos antiguos.
2. **Portada.** Una `column_list` superior con callouts por disciplina ("Fútbol", "Fútbol 8",
   "Fútbol de salón", "Fútbol 7") que enlazan a las páginas de torneos (11 torneos hoy). Luego
   "Noticias 📰" (hoy: un texto y un bookmark a Facebook "Fuerza Deportiva El Peñol"; puede
   recibir imágenes u otro contenido), "Programación de hoy" (vistas enlazadas filtradas por
   fecha) y "Patrocina" (imágenes en columnas). El contenido de estas secciones cambia libremente.
3. **Bases de datos por torneo** (Torneo Veredal):
   - *Equipos*: `Equipo` (title), `Grupo` (multi_select), fórmulas `PJ, PG, PE, PP, GF, GC, GD,
     PTS, JL`, conteos de tarjetas (`Número de amarillas/azules/rojas`).
   - *Programación*: `Partido` (title), `Equipo 1`/`Equipo 2` (relation), `Equipo 1 Goles`/`Equipo 2
     Goles` (number), `Jugado`, `Por W Equipo 1`, `Por W Equipo 2` (checkbox), `Date` (date con
     hora y zona `America/Bogota`), `Fase del torneo` (select).
   - *Jugadores*: `Nombre` (title), `Equipo` (relation), `Goles` (rollup), `Es arquero`
     (checkbox), `Goles en contra` (formula).
   - *Tarjetas por partido*: `ID` (title), `Tarjeta` (select), `Nombre` (relation a jugador),
     `Equipo` (relation), `Partido` (relation), `Pagada` (checkbox, interno, NO se publica).
   - Los nombres de bases varían entre torneos ("V001 Programación Veredal Fútbol"); los
     nombres de propiedades parecen consistentes porque los torneos se duplican de una plantilla
     **[VERIFICAR EN SPIKE en los 11 torneos]**.
4. **La vista "Tabla de posiciones"** ordena por `PTS ↓, GD ↓, GF ↓, GC ↓, JL ↑` y filtra por grupo.
5. **El endpoint público del sitio publicado** (`<sitio>.notion.site/api/v3`) entrega estructura,
   vistas (orden/filtros) e ids de colecciones sin autenticación, pero **no** entrega valores
   de fórmulas ni rollups, y **no** permite CORS (no se puede llamar desde el navegador).
6. **Los archivos** (logos, PDF) están en URLs firmadas de S3 que caducan.

## Decisiones

### D1. Obtención de datos: híbrido "estructura pública + valores oficiales", en build

- **Decision**: un script de build en dos pasos:
  1. *Descubrimiento* con el endpoint del sitio publicado: recorre la portada pública, obtiene
     disciplinas → torneos → vistas enlazadas → **ids de las bases de origen**, el orden y los
     filtros de cada vista, el reglamento y los bloques de contenido libre (portada y torneos).
  2. *Valores* con la API oficial (`@notionhq/client`, token de integración): consulta cada base de
     origen por su id y obtiene filas con fórmulas y rollups ya calculados. **Verificado
     2026-12-10**: el id de colección del sitio publicado es el **id del data source** en la API
     oficial (`POST /v1/data_sources/{id}/query`), no el id de la base.
- **Rationale**: es la única combinación que cumple a la vez SC-008 (un torneo nuevo aparece sin
  tocar el sitio, porque la portada pública es el "índice"), FR-004 (valores calculados por
  Notion) y "los administradores no cambian su forma de trabajar". La API oficial no soporta
  vistas enlazadas, así que por sí sola no puede saber qué bases corresponden a qué torneo
  público.
- **Alternatives considered**:
  - *Solo API oficial, recorriendo "Administración"*: incluye torneos antiguos y obliga a
    emparejar por nombre ("Torneo Veredal" ↔ "V001 26/10/26 Torneo Veredal Fútbol"): frágil.
  - *Solo API oficial + archivo de configuración manual torneo→ids*: viola SC-008.
  - *Solo endpoint público + recalcular fórmulas*: duplica la lógica de Notion (riesgo de
    diferencias, viola FR-004).
  - *Pedir a los admins una base "Configuración"*: cambia su flujo de trabajo.
- **Riesgo verificado durante la exploración**: el endpoint respondió **403** a un cliente que no
  era curl (urllib de Python). El spike (T007) DEBE confirmar que responde desde Node con un
  User-Agent honesto del proyecto, **sin** imitar a un navegador ni a curl.
- **Plan B (si el endpoint bloquea al cliente del proyecto)**: descubrir con la API oficial
  desde "Administración Deporte Comunitario" (páginas de torneo → `child_database` → data
  sources) y mantener `notion.overrides.json` con la relación entre cada torneo publicado y su
  página de administración (y su disciplina). Un torneo nuevo sin relacionar abre un issue
  (D10). Esto degrada SC-008 a "un cambio de una línea en el archivo de overrides", lo que
  requeriría enmendar la spec.
- **Mitigación del riesgo del endpoint no oficial**: el descubrimiento produce un *manifiesto*
  (`torneo → ids de bases + orden de vistas`). Si falla, se reutiliza el manifiesto del último
  despliegue exitoso (publicado en el sitio) y se emite una alerta. Se permite un archivo opcional
  `notion.overrides.json` para forzar ids si alguna vez fuera necesario.

### D2. API oficial: versión y límites

- **Decision**: `@notionhq/client` en su última versión estable, con la versión de API
  `2025-09-03` o posterior (modelo *data sources*), consultando directamente
  `data_sources/{id de colección}/query`. Cola de peticiones con máximo 3
  req/s y reintentos con backoff ante 429/5xx.
- **Rationale**: estimado de ~11 torneos × 4 bases × 1–2 páginas ≈ 100 peticiones (< 1 min).
- **Riesgo**: las propiedades `relation` y `rollup` de una página pueden truncarse a 25
  elementos. Solo usamos relaciones de un elemento (equipo de un partido/jugador/tarjeta) y
  fórmulas numéricas, así que no aplica **[VERIFICAR EN SPIKE]**.
- **Alternatives considered**: `fetch` manual a la API REST (más código sin beneficio).

### D3. Mapeo de propiedades por nombre con alias + validación

- **Decision**: cada tipo de base (Equipos, Programación, Jugadores, Tarjetas) se identifica por
  las propiedades que contiene (p. ej. tiene `PTS` → Equipos), no por su nombre. Cada campo
  del dominio se busca por una lista de alias (`["PTS", "Puntos"]`). La salida se valida con
  Zod; los errores se acumulan por torneo. Ver [contracts/notion-mapping.md](./contracts/notion-mapping.md).
- **Rationale**: los ids de propiedades cambian entre bases duplicadas; los nombres son lo que
  los administradores ven y mantienen.

### D4. Espejo de vistas (filtros + orden) — *revisada tras el spike*

- **Decision**: cada sección de un torneo replica **la vista enlazada** que Notion muestra en la
  página pública: se toman las filas de su base (API oficial), se aplican los **filtros** de la
  vista (`format.property_filters` y `query2.filter`) y su **orden** (`query2.sort`), todo por
  **id de propiedad** (el id de la API oficial, decodificado, es el mismo del sitio publicado;
  verificado 37/37). Concretamente:
  - **Posiciones**: una tabla por cada vista "Tabla de posiciones", en el orden de la página. El
    nombre del grupo es el encabezado inmediatamente anterior ("Grupo A") o, si no hay, el valor
    del filtro de grupo; si tampoco, `null`. Los equipos del torneo = unión de esas tablas.
  - **Goleadores / Valla menos vencida**: filas de la vista con sus filtros (p. ej. `Tiene más
    de un gol`, `Es arquero`, exclusión de un equipo); la **métrica** es la primera propiedad del
    orden de la vista (p. ej. `Goles`, `Goles en contra total`).
  - **Programación** y **Tarjetas**: filas de la vista con sus filtros.
  - **Bases compartidas entre torneos** (Gremios, Institucional y Libre usan las mismas bases
    F7001, y solo la tabla de posiciones filtra por `Torneo`): cuando una base aparece en más de
    un torneo, partidos, jugadores y tarjetas se restringen además a los que referencian a un
    equipo del torneo.
  - Si una vista no tiene orden, se usa el orden por defecto (`PTS ↓, GD ↓, GF ↓, GC ↓, JL ↑` en
    posiciones). Un operador de filtro no soportado se ignora con *warning*.
- **Operadores observados**: `enum_contains`, `enum_is`, `checkbox_is`,
  `relation_does_not_contain` (se soportan además sus negaciones y `relation_contains`).
- **Rationale**: es lo más fiel a Notion (principio I): el sitio muestra exactamente las filas que
  ve el público en Notion, y resuelve las bases compartidas sin configuración.
- **Alternatives considered**: grupos solo por la propiedad `Grupo` (decisión anterior): no
  separa los torneos que comparten base; adivinar métricas por alias de nombre: hay 4 variantes
  de "Goles en contra".

- **Etapas** (2026-12-13): un título de la página del torneo (cualquier nivel) que no es
  "Grupo X" ni el nombre de una sección, y que antecede a vistas enlazadas (pueden mediar
  encabezados de grupo, archivos, subpáginas, separadores o textos vacíos), abre una etapa
  ("Segunda Ronda", "Torneo A"). Cada vista hereda la etapa vigente; las tablas se agrupan por
  etapa. Un título seguido solo del reglamento es estructural (no es contenido libre).

### D5. Framework y estilos: Astro (estático) + TypeScript strict + Tailwind CSS

- **Decision**: Astro con `output: 'static'`, componentes `.astro` sin JS por defecto, y pequeñas
  "islas" de JS sin framework solo donde hace falta: el filtro por equipo, el cálculo de "hoy" y
  el aviso de sin conexión.
- **Rationale**: HTML estático, casi sin JS (presupuesto ≤ 100 KB, gama baja), rutas por archivo
  y buen soporte de PWA.
- **Alternatives considered**: Next.js export (más JS en el cliente); Vite + React SPA (peor primera
  carga y SEO, todo es JS); SvelteKit static (válido, pero con menos integración PWA probada).

### D6. "Programación de hoy" correcta aunque el build sea de ayer

- **Decision**: el build embebe en la portada dos listas: (a) los partidos desde ayer hasta 14
  días adelante, para calcular "hoy", y (b) los **10 próximos partidos pendientes sin límite de
  fecha**, para cuando no haya partidos hoy (p. ej. un receso entre rondas). Un script pequeño
  en el cliente calcula "hoy" con la zona `America/Bogota`. Sin JS se muestran los partidos de
  la fecha del build.
- **Rationale**: cumple el escenario 4 de la US2 sin servidor.

### D7. PWA y modo sin conexión

- **Decision** (revisada en implementación, 2026-12-13): service worker propio y pequeño
  (`public/sw.js`, sin dependencias): precache del "app shell" (portada, lista de torneos,
  `/instalar/`, manifest, íconos), *network-first* para las páginas HTML y `/data/` (cae a caché
  sin conexión) y *cache-first* para `/_astro/*` y `/media/*` (nombres con hash, inmutables).
  Manifest en español (`public/manifest.webmanifest`) con íconos "maskable". Página `/instalar/`
  con instrucciones para Android e iOS.
- **Por qué se descartó `@vite-pwa/astro`**: su v2 (única compatible con Astro 7) depende de
  `@unplugin-pwa/*` 0.0.x y de forks nuevos de Workbox; para un sitio estático con dos
  estrategias de caché, ~60 líneas propias son más simples y auditables (principio VI).
- **Rationale**: FR-019/FR-020 y principio IV. El código no usa APIs exclusivas del navegador, así
  que es compatible con Capacitor en el futuro.

### D8. Archivos de Notion (logos, PDF)

- **Decision**: el build descarga las imágenes y PDF a `public/media/` con nombre por hash del
  contenido y los optimiza (imágenes a WebP con un ancho máximo).
- **Rationale**: las URLs de Notion caducan; además así funcionan sin conexión y pesan menos.

### D9. Hosting y CI/CD: GitHub Pages + GitHub Actions

- **Decision**: workflow `deploy.yml` con disparadores `workflow_dispatch` y `push` a `main`. La
  actualización cada 30 min la lanza un servicio externo gratuito (cron-job.org) llamando a
  `POST /repos/{repo}/actions/workflows/deploy.yml/dispatches` con un token *fine-grained* de
  permiso mínimo (*Actions: read and write* sobre este repo), guardado solo en ese servicio.
  *Actualización 2026-12-14*: el `schedule` de GitHub se descartó porque, aun con el autor del
  commit asociado a una cuenta (requisito para que se dispare), ejecutaba muy pocas de las corridas. Pasos: instalar → typecheck/lint/test
  → `fetch-data` → `astro build` → desplegar con `actions/deploy-pages`. Si `fetch-data` falla, el
  job falla y GitHub Pages conserva el despliegue anterior.
- **Rationale**: gratis con repo público; el token vive como secreto `NOTION_TOKEN`.
- **Riesgos**:
  - El cron de GitHub puede retrasarse unos minutos; cada 30 min deja margen para SC-004 (≤ 60 min).
  - GitHub **desactiva los workflows programados tras 60 días sin actividad** en el repo.
    Mitigación: un paso que mantiene el workflow activo vía la API (`gh workflow enable`)
    ejecutado por el propio workflow, documentado en el quickstart.
- **Alternatives considered**: Cloudflare Pages / Netlify (también gratis; se descarta por tener
  todo en GitHub con un solo proveedor y sin límites de minutos de build relevantes).

### D10. Avisos a administradores ante datos inválidos

- **Decision**: el script genera un reporte de validación. Si hay torneos con errores: se publica
  el resto, el torneo afectado usa sus datos del último snapshot publicado (si existe) y el
  workflow crea o actualiza un *issue* de GitHub "⚠️ Problemas de datos en Notion" con el detalle
  (con `GITHUB_TOKEN`; GitHub notifica por correo). Cuando se corrige, el issue se cierra.
- **Rationale**: aviso gratuito y automático (FR-005, edge case de datos inválidos).

### D11. Pruebas

- **Decision**: Vitest para el mapeo y las transformaciones, con fixtures JSON grabadas de Notion
  (sin red). Playwright para pruebas *smoke* a 360 px y 1280 px de las rutas principales sobre un
  snapshot de fixture (sin scroll horizontal, contenido clave visible). Lighthouse CI opcional
  manual.
- **Rationale**: la constitución exige pruebas de la capa de datos; Playwright se justifica por
  SC-005/FR-017 (responsive verificable).

### D12. Runtime y calidad

- **Decision**: Node.js 24 LTS, npm, ESLint + Prettier, `astro check` para typecheck.
- **Dependencias de desarrollo** (justificación exigida por la constitución, principio VI):
  - `tsx`: ejecutar `scripts/*.ts` (fetch-data, spike) sin paso de compilación.
  - `eslint-plugin-astro` y `prettier-plugin-astro`: lint y formato de archivos `.astro`.
  - `@axe-core/playwright`: verificación automática de accesibilidad (SC-007).
  - `zod`: validación del snapshot (principio V); es dependencia de build, no llega al cliente.
  - `vitest` y `@playwright/test`: ver D11.
  - `dotenv`: cargar `NOTION_TOKEN` desde `.env` en desarrollo local.
  - `globals`: definiciones de entorno (Node/navegador) para ESLint.

### D13. Slugs y URLs

- **Decision**: slug a partir del nombre del torneo/equipo normalizado (sin tildes ni emojis,
  minúsculas, guiones); si hay colisión se añade un sufijo. Base path del sitio `/<repo>/`.
- **Rationale**: URLs legibles para compartir por WhatsApp (FR-021). Si un torneo se renombra, el
  enlace viejo cae en la página 404 con enlace a la lista de torneos (edge case aceptado).

### D14. Contenido libre como bloques genéricos

- **Decision**: las secciones de la portada (salvo las generadas con datos) y el contenido propio
  de cada página de torneo se convierten en una lista de `ContentBlock` (data-model.md) y se
  renderizan con un componente recursivo `ContentBlocks.astro`. Las imágenes y los archivos pasan
  por `media.ts` (D8). Los videos de YouTube y Facebook se embeben con carga diferida (facade: una
  miniatura con botón, y el iframe solo se carga al tocar, para respetar el presupuesto de
  rendimiento). Los bloques no soportados se convierten en enlace o se omiten con aviso.
- **Rationale**: los administradores agregan imágenes, textos o secciones nuevas sin avisar
  (FR-024–FR-026, SC-008). Fijar la portada a "un enlace + logos" rompería el principio I.
- **Alternatives considered**: `react-notion-x` (renderiza el formato no oficial, pero trae React
  al cliente y el estilo de Notion, contra los principios III y VI); secciones fijas en el
  código (obligan a cambiar el sitio cuando cambia Notion).

### D15. Altas y bajas de torneos

- **Decision**: el descubrimiento de cada build define el conjunto de torneos. El respaldo (D10)
  solo rellena torneos presentes en ese conjunto. Las páginas de torneos quitados dejan de
  generarse y caen en el 404 (con enlace a la lista). Si el descubrimiento falla, se usa el
  manifiesto anterior completo y se abre un issue.
- **Rationale**: FR-024; evita "torneos fantasma" revividos por el respaldo.

## Resultados del spike (2026-12-10)

- ✅ El endpoint del sitio publicado responde desde Node con el User-Agent honesto del proyecto;
  no se necesita el plan B de D1.
- ✅ Las 11 páginas de torneo y todas sus bases son accesibles con la API oficial; el rollup
  `Goles` trae valor numérico; ids de propiedad coinciden entre ambas APIs.
- ⚠️ 3 torneos comparten bases (F7001) → D4 revisada (espejo de vistas).
- ⚠️ Variantes de nombres: arquero (`Es arquero`/`Es arquera`/`Es portero`/`Es Portera`), fecha
  (`Date`/`Fecha`), fase (`Fase del torneo`/`Fase`), goles en contra (4 variantes), equipo de una
  tarjeta (`Equipo`/`Equipo para el JL`). Con D4 la métrica sale del orden de la vista; los alias
  quedan como respaldo (contracts/notion-mapping.md).
- ⚠️ Campo Pueblo: la vista "Goleadores" usa una base de **eventos de gol** (`Goles`, `Nombre`
  relación a jugador). Para goleadores se usa la base de jugadores (la de "Valla") con su rollup
  `Goles` y filtro `> 0` cuando la vista de goleadores no es de jugadores.
- Bloques en páginas de torneo: `file` (reglamento), `divider`, `collection_view_page`,
  `sub_sub_header`/`header` (grupos), `text`, `page`. En la portada además `callout`, `bookmark`,
  `image`, `column_list`, `copy_indicator` (se ignora).

## Pendientes para el spike (primera tarea de implementación)

1. ~~Confirmar que la API oficial devuelve fórmulas~~ ✅ verificado en Equipos (PJ, PG, GD, PTS,
   JL, Grupo). Falta confirmar rollups de Jugadores (`Goles`).
2. ~~Confirmar el id~~ ✅ id de colección = id de data source.
3. Recorrer los 11 torneos y completar los alias de [notion-mapping](./contracts/notion-mapping.md);
   inventariar los tipos de bloque usados en la portada y en las páginas de torneos.
5. Confirmar que el endpoint del sitio publicado responde desde Node con el User-Agent del
   proyecto (D1, riesgo verificado); si no, activar el plan B de D1.
4. ✅ Conexión "Sitio Torneos" con acceso a "Deporte Comunitario" y "Administración Deporte
   Comunitario" verificada.

<!--
Sync Impact Report
- Version change: (template) → 1.0.0
- Modified principles: n/a (initial ratification)
- Added principles:
  I. Notion es la única fuente de verdad
  II. Solo frontend, cero costo
  III. Mobile-first, accesible y en español
  IV. Instalable hoy, multiplataforma mañana
  V. Resiliencia ante cambios en Notion
  VI. Simplicidad
- Added sections: Restricciones técnicas, Flujo de desarrollo (SDD)
- Removed sections: none
- Templates: plan/spec/tasks templates read this file at runtime; no edits required.
- Deferred TODOs: none
-->

# Inderpe Torneos Constitution

## Core Principles

### I. Notion es la única fuente de verdad

- Todo dato deportivo mostrado (torneos, equipos, partidos, resultados, posiciones,
  goleadores, tarjetas, noticias, patrocinadores) DEBE provenir del espacio de Notion
  "Deporte Comunitario". La app NO DEBE tener datos deportivos escritos a mano en el código.
- La app es de solo lectura: NO DEBE escribir ni modificar nada en Notion.
- Cuando Notion ya calcula un valor (fórmulas/rollups como PTS, PJ, GD), la app DEBE usar
  ese valor en lugar de recalcularlo, para que ambos sitios muestren siempre lo mismo.
- Los administradores NO DEBEN tener que cambiar su forma de trabajar en Notion para que la
  app funcione.

**Razón**: el objetivo es mejorar la visualización, no crear un segundo sistema que haya que
mantener sincronizado.

### II. Solo frontend, cero costo

- El producto publicado DEBE ser un sitio estático (HTML/CSS/JS) sin servidores propios ni
  bases de datos en tiempo de ejecución.
- Los datos de Notion DEBEN obtenerse en tiempo de build (API oficial de Notion) y
  regenerarse de forma programada.
- El token de la integración de Notion DEBE vivir únicamente como secreto del CI. NUNCA debe
  aparecer en el repositorio, en el bundle del cliente ni en los logs.
- Hosting, CI y dominio DEBEN ser gratuitos (subdominio del proveedor de hosting).

**Razón**: el proyecto es comunitario y sin presupuesto; un sitio estático es gratis, rápido
y no tiene superficie de ataque de servidor.

### III. Mobile-first, accesible y en español

- Cada pantalla DEBE diseñarse primero para móviles (ancho mínimo 360 px) y adaptarse a
  tablet y escritorio sin scroll horizontal de página. Las tablas anchas DEBEN tener una
  alternativa legible en móvil.
- La interfaz DEBE estar en español (es-CO), con fechas y horas en zona `America/Bogota`.
- DEBE cumplir WCAG 2.1 AA en contraste, tamaño de toque (≥ 44 px) y navegación por teclado.
- Presupuesto de rendimiento: Lighthouse móvil ≥ 90 en Performance y Accessibility; JS de
  cliente por página ≤ 100 KB comprimido.

**Razón**: la mayoría de usuarios consulta desde celulares, muchos de gama baja y con datos
limitados.

### IV. Instalable hoy, multiplataforma mañana

- La app DEBE ser una PWA instalable en Android e iOS (manifest, íconos, service worker) y
  DEBE mostrar los últimos datos descargados cuando no haya conexión.
- El código NO DEBE depender de APIs exclusivas del navegador sin alternativa, para poder
  empaquetarse después con Capacitor para Play Store / App Store sin reescritura.

**Razón**: la PWA es la única vía gratuita para ambos sistemas; las tiendas quedan como paso
futuro opcional.

### V. Resiliencia ante cambios en Notion

- Todo acceso a Notion DEBE pasar por una única capa de datos que transforma las respuestas
  en un modelo de dominio tipado (Torneo, Equipo, Partido, etc.). Los componentes de UI NUNCA
  leen estructuras crudas de Notion.
- La capa de datos DEBE validar los datos con esquemas. Si un torneo tiene datos inválidos o
  falta una propiedad esperada, el build DEBE reportarlo claramente; un torneo roto NO DEBE
  romper la publicación de los demás.
- Si la descarga desde Notion falla por completo, el despliegue DEBE abortarse y el sitio
  publicado anterior DEBE seguir en línea.
- Cada página DEBE mostrar la hora de la última actualización de datos.

**Razón**: los administradores editan Notion libremente; renombrar una columna o duplicar un
torneo no debe tumbar el sitio.

### VI. Simplicidad

- Se prefiere la solución más simple que cumpla la especificación (YAGNI). Toda dependencia
  nueva DEBE justificarse en el plan de la feature.
- No se agregan cuentas de usuario, comentarios, analítica invasiva ni funcionalidades que
  no estén en una especificación aprobada.

## Restricciones técnicas

- Stack: Astro (salida estática) + TypeScript en modo `strict` + Tailwind CSS.
- Datos: SDK oficial `@notionhq/client`, ejecutado solo en build.
- Pruebas: Vitest para la capa de datos y transformaciones; las pruebas usan respuestas de
  Notion grabadas (fixtures), nunca la red.
- Hosting: GitHub Pages. CI/CD: GitHub Actions con build programado (cron) y manual.
- Runtime: Node.js LTS.

## Flujo de desarrollo (SDD)

- Toda funcionalidad sigue el ciclo de Spec Kit: `/speckit-specify` → (`/speckit-clarify`)
  → `/speckit-plan` → `/speckit-tasks` → (`/speckit-analyze`) → `/speckit-implement`.
- No se escribe código de una feature sin `spec.md` y `plan.md` aprobados en
  `specs/<NNN-feature>/`.
- Toda transformación de datos de Notion DEBE tener pruebas antes de considerarse terminada.
- Gates de CI obligatorios antes de publicar: typecheck, lint, pruebas y build.
- Especificaciones y documentación en español; identificadores de código en inglés.

## Governance

- Esta constitución prevalece sobre cualquier otra práctica del proyecto. Cada `plan.md`
  DEBE incluir la verificación "Constitution Check" contra estos principios, y cualquier
  desviación DEBE justificarse en su sección de complejidad.
- Enmiendas: se proponen por escrito, se documenta el impacto y se actualiza la versión.
- Versionado semántico: MAJOR = se elimina o redefine un principio; MINOR = se agrega un
  principio o sección; PATCH = aclaraciones de redacción.
- La guía operativa para agentes vive en `CLAUDE.md`.

**Version**: 1.0.0 | **Ratified**: 2026-12-09 | **Last Amended**: 2026-12-09

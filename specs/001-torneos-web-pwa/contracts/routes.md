# Contract: Rutas públicas (UI)

Todas las rutas cuelgan del base path del sitio (`/<repo>/`). Son páginas estáticas, se pueden
compartir y abrir directamente (FR-021), y cada una muestra "Actualizado: <fecha y hora>" (FR-003).

| Ruta | Contenido | Historia |
|---|---|---|
| `/` | Programación de hoy por disciplina y torneo (o próximos partidos), accesos a torneos y las secciones de contenido libre de la portada de Notion en su orden (Noticias, Patrocina, otras), cada una con ancla `#{seccion}` | US2, US6 |
| `/torneos/` | Torneos agrupados por disciplina | US1 |
| `/torneos/{torneo}/` | Bloque "Información" (si hay contenido libre) + posiciones por grupo (sección por defecto) | US1, US6 |
| `/torneos/{torneo}/programacion/` | Próximos y resultados por fecha y fase; filtro por equipo (`?equipo={equipo}`) | US3 |
| `/torneos/{torneo}/goleadores/` | Goleadores | US4 |
| `/torneos/{torneo}/valla-menos-vencida/` | Arqueros por goles recibidos | US4 |
| `/torneos/{torneo}/tarjetas/` | Tarjetas por partido | US4 |
| `/torneos/{torneo}/equipos/{equipo}/` | Ficha de equipo | US7 |
| `/instalar/` | Instrucciones de instalación Android / iOS | US5 |
| `/404.html` | "Página no encontrada" con enlace a `/torneos/` | Edge case |
| `/data/snapshot.json` | Snapshot público (ver [snapshot.md](./snapshot.md)); lo usa el siguiente build como respaldo | D1, D10 |
| `/media/*` | Logos y reglamentos descargados | D8 |

## Reglas

- La navegación de un torneo muestra solo las pestañas de secciones con datos (FR-010). El
  reglamento es un enlace al PDF en `/media/`, no una ruta.
- Las rutas de secciones sin datos no se generan; acceder a ellas da 404.
- `{torneo}` y `{equipo}` son slugs (research D13).
- Navegación principal fija en móvil (abajo): Hoy · Torneos · Instalar.

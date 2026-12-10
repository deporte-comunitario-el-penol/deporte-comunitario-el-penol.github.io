# Contract: Mapeo Notion → dominio

Acuerdo con los administradores de Notion: **qué debe existir en Notion para que el sitio lo
muestre**. Los nombres se comparan sin distinguir mayúsculas, tildes, emojis ni espacios
sobrantes. La lista de alias se completa en el spike con los 12 torneos (research, pendientes).

## Descubrimiento (página pública "Deporte Comunitario")

| Elemento | Cómo se identifica |
|---|---|
| Disciplinas y torneos | Callouts dentro de la primera `column_list` de la portada; título del callout = disciplina; páginas hijas/enlazadas = torneos |
| Secciones de contenido libre | Cada encabezado de nivel 1 (`header`) de la portada y los bloques que le siguen hasta el próximo encabezado de nivel 1, **excepto** "Programación de hoy" (se genera con datos) y la `column_list` de disciplinas. `kind` por título: contiene "noticia" → news; empieza por "patrocin" → sponsors; otro → generic |
| Información del torneo | Bloques de la página del torneo que no son estructurales (vistas enlazadas, encabezados "Grupo X", archivo de reglamento, separadores sueltos) |
| Reglamento | Primer bloque de archivo PDF en la página del torneo |
| Bases del torneo | Ids de colección de las vistas enlazadas de la página del torneo (y de sus subpáginas) |
| Grupos | La pertenencia sale **solo** de la propiedad `Grupo` de Equipos. De las vistas "Tabla de posiciones" se toma únicamente el orden (`sort`) de la primera encontrada; los encabezados "Grupo X" no definen grupos (research D4) |

## Clasificación de bases (por propiedades presentes)

| Tipo | Se reconoce si tiene… |
|---|---|
| Equipos | `PTS` y `PJ` |
| Programación | `Equipo 1 Goles` y `Equipo 2 Goles` |
| Jugadores | `Es arquero` |
| Tarjetas | `Tarjeta` (select) |

## Campos

| Dominio | Base | Propiedad(es) aceptada(s) | Tipo Notion |
|---|---|---|---|
| Team.name | Equipos | `Equipo` (title) | title |
| Team.group | Equipos | `Grupo` | multi_select/select (primer valor) |
| StandingRow.played…points | Equipos | `PJ`, `PG`, `PE`, `PP`, `GF`, `GC`, `GD`, `PTS` | formula (number) |
| StandingRow.fairPlay | Equipos | `JL` | formula (number), opcional |
| Team.cards | Equipos | `Número de amarillas`, `Número de azules`, `Número de rojas` | formula, opcionales |
| Match.homeTeamId / awayTeamId | Programación | `Equipo 1`, `Equipo 2` | relation (1) |
| Match.homeGoals / awayGoals | Programación | `Equipo 1 Goles`, `Equipo 2 Goles` | number |
| Match.status | Programación | `Jugado` | checkbox |
| Match.walkover | Programación | `Por W Equipo 1`, `Por W Equipo 2` | checkbox |
| Match.kickoff | Programación | `Date`, `Fecha` | date |
| Match.phase | Programación | `Fase del torneo`, `Fase` | select |
| Player.name | Jugadores | `Nombre` (title) | title |
| Player.teamId | Jugadores | `Equipo` | relation (1) |
| Player.goals | Jugadores | `Goles` | rollup/formula/number |
| Player.isGoalkeeper | Jugadores | `Es arquero` | checkbox |
| Player.goalsConceded | Jugadores | `Goles en contra` | formula/number |
| Card.type | Tarjetas | `Tarjeta` (valores con "amarilla"/"azul"/"roja") | select |
| Card.playerId / teamId / matchId | Tarjetas | `Nombre`, `Equipo`, `Partido` | relation (1) |

**Nunca se leen**: `Pagada`, `Nota` u otras propiedades no listadas (FR-023).

## Bloques de contenido soportados

`paragraph`, `header`/`sub_header`/`sub_sub_header`, `bulleted_list`/`numbered_list`, `image`,
`callout`, `quote`, `divider`, `bookmark`, `video`, `embed`, `file`/`pdf`, `column_list`/`column`,
`link_to_page`/`page` (→ enlace a la página del torneo si es un torneo; si no, se omite). Otros:
enlace si tienen URL; si no, se omiten con *warning* (FR-026).

## Comportamiento ante incumplimiento

- Falta una propiedad *requerida* (en negrita en el reporte: nombre del equipo, PTS, equipos del
  partido): error del torneo → `status = stale` (research D10).
- Falta una propiedad *opcional* (JL, conteos de tarjetas, fase): *warning*, el campo queda `null`/0.
- No se encuentra una base de un tipo: se omite esa sección del torneo y se registra un *warning*.

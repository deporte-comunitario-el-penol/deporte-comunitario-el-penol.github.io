# Data Model: Sitio de torneos Deporte Comunitario

Modelo de dominio que produce la capa de datos en build y que consume la UI. La UI **nunca** ve
estructuras de Notion. El formato serializado es el *snapshot* descrito en
[contracts/snapshot.md](./contracts/snapshot.md); el origen de cada campo en Notion está en
[contracts/notion-mapping.md](./contracts/notion-mapping.md).

## Diagrama

```text
Snapshot
 ├── meta (generatedAt, sourceVersion, issues[])
 ├── home (sections[] ─→ ContentBlock[])
 ├── disciplines[] ─→ Tournament (slugs)
 └── tournaments[] ──┬── groups[] ── standings[] ─→ Team
                     ├── info: ContentSection | null
                     ├── teams[]
                     ├── matches[] ─→ Team (home, away)
                     ├── players[] ─→ Team
                     └── cards[] ──→ Player, Team, Match
```

## Entidades

### Discipline

Entidad **abierta** (no es una enumeración cerrada, FR-024): `slug` (string, único), `label`
(texto del callout de la portada, p. ej. "Fútbol de salón") y `tournaments` (slugs, en el orden de
la portada). Se obtiene de los callouts de la portada. Hoy existen "Fútbol", "Fútbol 8", "Fútbol
de salón" y "Fútbol 7", pero pueden aparecer otras. Una disciplina sin torneos no se publica.

### Tournament

| Campo | Tipo | Regla |
|---|---|---|
| id | string | id de la página pública del torneo en Notion |
| slug | string | único en el snapshot; ver research D13 |
| name | string | título de la página, sin espacios sobrantes |
| discipline | string | `Discipline.slug`; requerido |
| regulationUrl | string \| null | ruta local al PDF descargado |
| info | ContentSection \| null | contenido libre de la página del torneo (bloque "Información"); `null` si no hay |
| status | `"ok" \| "stale" \| "empty"` | `stale` = datos del snapshot anterior por error de validación; `empty` = sin equipos ni partidos |
| updatedAt | ISO datetime | momento en que se obtuvieron sus datos |
| groups | Group[] | ≥ 1 si hay equipos; un único grupo `null` si el torneo no tiene grupos |
| teams, matches, players, cards | listas | pueden estar vacías |
| scorers, goalkeepers | string[] | ids de jugadores en el orden y con los filtros de las vistas "Goleadores" y "Valla" de Notion (research D4) |
| sections | conjunto | secciones con datos (`standings`, `schedule`, `scorers`, `goalkeepers`, `cards`, `regulation`); la UI omite las ausentes (FR-010) |

### Group

| Campo | Tipo | Regla |
|---|---|---|
| stage | string \| null | etapa: título de la página de Notion que precede a la vista y no es "Grupo X" ni el nombre de una sección ("Segunda Ronda", "Torneo A"); `null` si no hay (research D4) |
| name | string \| null | encabezado anterior a la vista ("Grupo A") → valor del filtro de grupo → `null` (research D4) |
| standings | StandingRow[] | filas de la vista con sus filtros y su orden (research D4) |

### StandingRow

`position` (1..n, según el orden), `teamId`, y los valores **tal como los calcula Notion**: `played`
(PJ), `won` (PG), `drawn` (PE), `lost` (PP), `goalsFor` (GF), `goalsAgainst` (GC), `goalDiff`
(GD), `points` (PTS), `fairPlay` (JL, puede ser `null`). Todos enteros; un valor no numérico es un
error de validación del torneo.

### Team

`id` (id de la fila en Notion), `slug` (único dentro del torneo), `name`, `group` (string | null),
`cards` `{ yellow, blue, red }` (enteros ≥ 0; 0 si falta).

### Etapas en partidos, jugadores y tarjetas

`Match.stage`, `Player.stage` y `Card.stage` (string | null): etapa de la vista de Notion
(con sus filtros, incluidos los de rollup `any`/`every`/`none`) que incluye la fila; `null` si el
torneo no se divide. La UI agrupa por etapa solo si hay dos o más (research D4).

### Match

| Campo | Tipo | Regla |
|---|---|---|
| id | string | id de la fila |
| homeTeamId / awayTeamId | string \| null | relación `Equipo 1` / `Equipo 2`; `null` si falta (se muestra "Por definir") |
| kickoff | `{ date: "YYYY-MM-DD", time: "HH:mm" \| null } \| null` | en hora de Bogotá; `time = null` → "Hora por confirmar"; `kickoff = null` → "Fecha por confirmar" |
| phase | string \| null | `Fase del torneo` |
| venue | string \| null | `Cancha` (opcional); se muestra en la tarjeta del partido si tiene valor |
| status | `"scheduled" \| "played"` | `played` si `Jugado` está marcado |
| homeGoals / awayGoals | int \| null | solo con `status = played` |
| walkover | `"home" \| "away" \| null` | `Por W Equipo 1/2` |

Transición de estado: `scheduled → played` cuando se marca `Jugado` en Notion (la app no escribe).
Un partido con `kickoff = null` se excluye de "hoy" y de los próximos, y se lista al final
de la programación como "Fecha por confirmar".

### Player

`id`, `name`, `teamId` (string | null), `goals` (int ≥ 0), `isGoalkeeper` (bool),
`goalsConceded` (int | null, solo arqueros). Goleadores = jugadores con `goals > 0`, ordenados
↓ (empates por nombre). Valla menos vencida = arqueros, ordenados por `goalsConceded` ↑.

### Card

`id`, `type` (`"yellow" | "blue" | "red"`, desde el select `Tarjeta` con alias de texto),
`playerId`, `teamId`, `matchId`, `note` (string | null; `note` = `Nota`, p. ej. fechas de sanción). **No** incluye `Pagada` (FR-023). Orden por fecha
del partido ↓.

### HomeContent

`sections[]`: ContentSection en el orden de la portada de Notion. Se excluyen las partes que el
sitio genera con datos (accesos por disciplina, "Programación de hoy"). Hoy serían "Noticias 📰"
y "Patrocina", pero puede haber más o menos.

### ContentSection

| Campo | Tipo | Regla |
|---|---|---|
| id | string | id del encabezado en Notion |
| title | string \| null | texto del encabezado (sin emojis para el slug, con emojis para mostrar) |
| slug | string | ancla única en la página (`#noticias`) |
| kind | `"news" \| "sponsors" \| "generic"` | por título ("noticias" / "patrocin…"); solo cambia la presentación (p. ej. grilla de logos) |
| blocks | ContentBlock[] | ≥ 1; una sección sin bloques no se publica |

### ContentBlock (unión discriminada por `type`)

| type | Campos |
|---|---|
| `heading` | `level` (2–4), `text` (RichText) |
| `paragraph` | `text` (RichText) |
| `list` | `ordered` (bool), `items` (RichText[] con hijos ContentBlock[] opcionales) |
| `image` | `src` (ruta local en /media/), `alt` (pie de foto → título de sección → "Imagen"), `caption` (RichText \| null), `width`, `height` |
| `callout` | `icon` (emoji \| null), `children` (ContentBlock[]) |
| `quote` | `text` (RichText) |
| `divider` | — |
| `link` | `url`, `title` \| null, `description` \| null (bookmarks y enlaces) |
| `video` | `url`, `provider` (`"youtube" \| "facebook" \| "other"`), `embedUrl` \| null |
| `file` | `src` (ruta local), `name`, `size` \| null |
| `columns` | `columns` (ContentBlock[][]) |

`RichText` = lista de fragmentos `{ text, bold?, italic?, underline?, strike?, code?, href? }`.
Bloques no soportados → `link` si tienen URL; si no, se omiten con *warning* (FR-026).

### SnapshotMeta

`generatedAt` (ISO), `schemaVersion` (int, para compatibilidad del snapshot anterior),
`issues[]` `{ tournament, severity: "error"|"warning", message }`.

## Reglas de validación transversales

- Ids referenciados (equipo de un partido, jugador de una tarjeta) deben existir en el mismo
  torneo; si no, se dejan en `null` y se registra un *warning*.
- Slugs únicos en su ámbito.
- **Altas y bajas (FR-024)**: el conjunto de torneos publicados es exactamente el del
  descubrimiento actual. El respaldo del snapshot anterior solo aplica a torneos que siguen en la
  portada de Notion; un torneo que ya no está, desaparece. Disciplinas sin torneos no se publican.
  Si el descubrimiento falla y se usa el manifiesto anterior, se publica ese conjunto (último
  estado conocido) y se registra un error.
- Un torneo con errores *bloqueantes* (no se encuentra la base de Equipos, o PTS no numérico) se
  marca `stale` y usa el snapshot anterior; sin snapshot anterior, se publica con `status = "empty"`
  y aviso.

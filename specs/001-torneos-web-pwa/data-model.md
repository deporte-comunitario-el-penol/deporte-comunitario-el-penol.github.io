# Data Model: Sitio de torneos Deporte Comunitario

Modelo de dominio que produce la capa de datos en build y que consume la UI. La UI **nunca** ve
estructuras de Notion. El formato serializado es el *snapshot* descrito en
[contracts/snapshot.md](./contracts/snapshot.md); el origen de cada campo en Notion está en
[contracts/notion-mapping.md](./contracts/notion-mapping.md).

## Diagrama

```text
Snapshot
 ├── meta (generatedAt, sourceVersion, issues[])
 ├── home (newsUrl, sponsors[])
 └── tournaments[] ──┬── groups[] ── standings[] ─→ Team
                     ├── teams[]
                     ├── matches[] ─→ Team (home, away)
                     ├── players[] ─→ Team
                     └── cards[] ──→ Player, Team, Match
```

## Entidades

### Discipline (enumeración)

`"futbol" | "futbol-salon" | "futbol-7" | "futbol-8"` con su etiqueta visible ("Fútbol",
"Fútbol de salón", "Fútbol 7", "Fútbol 8"). Se obtiene del callout de la portada donde aparece el
torneo. Un callout con un título desconocido genera una disciplina nueva con slug derivado (no
rompe el build).

### Tournament

| Campo | Tipo | Regla |
|---|---|---|
| id | string | id de la página pública del torneo en Notion |
| slug | string | único en el snapshot; ver research D13 |
| name | string | título de la página, sin espacios sobrantes |
| discipline | Discipline | requerido |
| regulationUrl | string \| null | ruta local al PDF descargado |
| status | `"ok" \| "stale" \| "empty"` | `stale` = datos del snapshot anterior por error de validación; `empty` = sin equipos ni partidos |
| updatedAt | ISO datetime | momento en que se obtuvieron sus datos |
| groups | Group[] | ≥ 1 si hay equipos; un único grupo `null` si el torneo no tiene grupos |
| teams, matches, players, cards | listas | pueden estar vacías |
| sections | conjunto | secciones con datos (`standings`, `schedule`, `scorers`, `goalkeepers`, `cards`, `regulation`); la UI omite las ausentes (FR-010) |

### Group

| Campo | Tipo | Regla |
|---|---|---|
| name | string \| null | "A", "B"… tal como en Notion; `null` = sin grupos |
| standings | StandingRow[] | ya ordenadas según la vista de Notion (research D4) |

### StandingRow

`position` (1..n, según el orden), `teamId`, y los valores **tal como los calcula Notion**: `played`
(PJ), `won` (PG), `drawn` (PE), `lost` (PP), `goalsFor` (GF), `goalsAgainst` (GC), `goalDiff`
(GD), `points` (PTS), `fairPlay` (JL, puede ser `null`). Todos enteros; un valor no numérico es un
error de validación del torneo.

### Team

`id` (id de la fila en Notion), `slug` (único dentro del torneo), `name`, `group` (string | null),
`cards` `{ yellow, blue, red }` (enteros ≥ 0; 0 si falta).

### Match

| Campo | Tipo | Regla |
|---|---|---|
| id | string | id de la fila |
| homeTeamId / awayTeamId | string \| null | relación `Equipo 1` / `Equipo 2`; `null` si falta (se muestra "Por definir") |
| kickoff | `{ date: "YYYY-MM-DD", time: "HH:mm" \| null }` | en hora de Bogotá; `time = null` → "Hora por confirmar" |
| phase | string \| null | `Fase del torneo` |
| status | `"scheduled" \| "played"` | `played` si `Jugado` está marcado |
| homeGoals / awayGoals | int \| null | solo con `status = played` |
| walkover | `"home" \| "away" \| null` | `Por W Equipo 1/2` |

Transición de estado: `scheduled → played` cuando se marca `Jugado` en Notion (la app no escribe).
Un partido sin fecha se excluye de "hoy" y se lista al final como "Fecha por confirmar".

### Player

`id`, `name`, `teamId` (string | null), `goals` (int ≥ 0), `isGoalkeeper` (bool),
`goalsConceded` (int | null, solo arqueros). Goleadores = jugadores con `goals > 0`, ordenados
↓ (empates por nombre). Valla menos vencida = arqueros, ordenados por `goalsConceded` ↑.

### Card

`id`, `type` (`"yellow" | "blue" | "red"`, desde el select `Tarjeta` con alias de texto),
`playerId`, `teamId`, `matchId` (string | null). **No** incluye `Pagada` (FR-023). Orden por fecha
del partido ↓.

### HomeContent

`newsUrl` (string | null, bookmark de "Noticias"), `newsLabel`, `sponsors[]` `{ image, alt }`
(rutas locales de imágenes optimizadas).

### SnapshotMeta

`generatedAt` (ISO), `schemaVersion` (int, para compatibilidad del snapshot anterior),
`issues[]` `{ tournament, severity: "error"|"warning", message }`.

## Reglas de validación transversales

- Ids referenciados (equipo de un partido, jugador de una tarjeta) deben existir en el mismo
  torneo; si no, se dejan en `null` y se registra un *warning*.
- Slugs únicos en su ámbito.
- Un torneo con errores *bloqueantes* (no se encuentra la base de Equipos, o PTS no numérico) se
  marca `stale` y usa el snapshot anterior; sin snapshot anterior, se publica con `status = "empty"`
  y aviso.

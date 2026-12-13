# Contract: Snapshot de datos

Interfaz entre la capa de datos (script de build) y la UI. Se escribe en
`src/data/snapshot.json` antes de `astro build` y se publica como `/data/snapshot.json`. Es la
serialización del [modelo de datos](../data-model.md). El esquema Zod en
`src/lib/domain/schema.ts` es la fuente normativa; este documento describe su forma.

```jsonc
{
  "meta": {
    "schemaVersion": 2,
    "generatedAt": "2026-12-10T14:30:00-05:00",
    "issues": [{ "tournament": "torneo-veredal", "severity": "warning", "message": "…" }]
  },
  "home": {
    "sections": [
      { "id": "1ba0fce1-…", "title": "Noticias 📰", "slug": "noticias", "kind": "news",
        "blocks": [
          { "type": "paragraph", "text": [{ "text": "Síguenos en Facebook:" }] },
          { "type": "link", "url": "https://www.facebook.com/…", "title": "Fuerza Deportiva El Peñol",
            "description": null },
          { "type": "image", "src": "/media/3f2a1b.webp", "alt": "Final del torneo",
            "caption": null, "width": 1080, "height": 720 }
        ] },
      { "id": "62a3fcf9-…", "title": "Patrocina", "slug": "patrocina", "kind": "sponsors",
        "blocks": [{ "type": "columns", "columns": [[{ "type": "image", "src": "/media/ab12cd.webp",
          "alt": "Patrocina", "caption": null, "width": 600, "height": 400 }]] }] }
    ]
  },
  "disciplines": [{ "slug": "futbol", "label": "Fútbol", "tournaments": ["torneo-veredal"] }],
  "tournaments": [{
    "id": "d6496e91-…", "slug": "torneo-veredal", "name": "Torneo Veredal",
    "discipline": "futbol", "status": "ok", "updatedAt": "…",
    "regulationUrl": "/media/9f8e7d.pdf",
    "info": null,
    "sections": ["standings", "schedule", "scorers", "goalkeepers", "cards", "regulation"],
    "groups": [{ "name": "A", "standings": [{ "position": 1, "teamId": "…", "played": 5,
      "won": 4, "drawn": 1, "lost": 0, "goalsFor": 12, "goalsAgainst": 3, "goalDiff": 9,
      "points": 13, "fairPlay": 2 }] }],
    "teams":   [{ "id": "…", "slug": "intralan-escavaciones", "name": "Intralan Escavaciones",
                  "group": "C", "cards": { "yellow": 2, "blue": 0, "red": 0 } }],
    "matches": [{ "id": "…", "homeTeamId": "…", "awayTeamId": "…",
                  "kickoff": { "date": "2026-12-06", "time": "21:00" }, "phase": "Fase 1",
                  "status": "played", "homeGoals": 1, "awayGoals": 6, "walkover": null }],
    "players": [{ "id": "…", "name": "…", "teamId": "…", "goals": 3,
                  "isGoalkeeper": false, "goalsConceded": null }],
    "cards":   [{ "id": "…", "type": "yellow", "playerId": "…", "teamId": "…", "matchId": "…",
                 "paid": false, "note": "2 fechas de sanción" }]
  }]
}
```

## Reglas de compatibilidad

- Cambios que rompen el formato incrementan `schemaVersion`. El build solo reutiliza un snapshot
  anterior (respaldo por torneo) si su `schemaVersion` coincide.
- Las rutas de `/media/` del snapshot anterior se descargan de nuevo del sitio publicado al
  reutilizarlo.
- `tournaments` contiene exactamente los torneos de la portada actual de Notion (FR-024).
- El snapshot no contiene el token ni propiedades de Notion fuera del mapeo (FR-023). `schemaVersion` 2
  agregó `Card.paid` y `Card.note`.

## Manifiesto de estructura

Junto al snapshot se publica `/data/manifest.json`: el resultado del descubrimiento (disciplinas,
torneos, vistas con filtros y orden). Si en un build falla la lectura de la portada pública, el
orquestador usa este manifiesto anterior como "último estado conocido" (research D1).

## Fixture

`tests/fixtures/snapshot.sample.json` es un snapshot válido para desarrollo y e2e
(`SNAPSHOT=fixture`). Su "hoy" es **2026-12-13**: las pruebas e2e fijan el reloj del navegador en
esa fecha (America/Bogota).

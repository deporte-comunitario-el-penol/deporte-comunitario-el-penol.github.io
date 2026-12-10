# Contract: Snapshot de datos

Interfaz entre la capa de datos (script de build) y la UI. Se escribe en
`src/data/snapshot.json` antes de `astro build` y se publica como `/data/snapshot.json`. Es la
serialización del [modelo de datos](../data-model.md). El esquema Zod en
`src/lib/domain/schema.ts` es la fuente normativa; este documento describe su forma.

```jsonc
{
  "meta": {
    "schemaVersion": 1,
    "generatedAt": "2026-12-10T14:30:00-05:00",
    "issues": [{ "tournament": "torneo-veredal", "severity": "warning", "message": "…" }]
  },
  "home": {
    "newsUrl": "https://www.facebook.com/…",
    "newsLabel": "Fuerza Deportiva El Peñol",
    "sponsors": [{ "image": "/media/ab12cd.webp", "alt": "Patrocinador 1" }]
  },
  "disciplines": [{ "slug": "futbol", "label": "Fútbol", "tournaments": ["torneo-veredal"] }],
  "tournaments": [{
    "id": "d6496e91-…", "slug": "torneo-veredal", "name": "Torneo Veredal",
    "discipline": "futbol", "status": "ok", "updatedAt": "…",
    "regulationUrl": "/media/9f8e7d.pdf",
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
    "cards":   [{ "id": "…", "type": "yellow", "playerId": "…", "teamId": "…", "matchId": "…" }]
  }]
}
```

## Reglas de compatibilidad

- Cambios que rompen el formato incrementan `schemaVersion`. El build solo reutiliza un snapshot
  anterior (respaldo por torneo) si su `schemaVersion` coincide.
- Las rutas de `/media/` del snapshot anterior se descargan de nuevo del sitio publicado al
  reutilizarlo.
- El snapshot no contiene datos internos (`Pagada`, notas de tarjetas) ni el token.

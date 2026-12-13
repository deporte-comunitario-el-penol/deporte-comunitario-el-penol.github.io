/**
 * Ficha de un equipo en un torneo (US7, FR-016): posición y grupo, partidos jugados y pendientes,
 * jugadores con goles y tarjetas. Solo selecciona datos ya calculados (Notion es la fuente).
 */
import type { Card, Group, Match, Player, StandingRow, Team, Tournament } from './schema';
import { groupSchedule, type Schedule } from './schedule';

export interface TeamView {
  team: Team;
  /** Fila de la tabla de posiciones y su grupo; null si el equipo no aparece en ninguna */
  standing: { row: StandingRow; group: Group } | null;
  matches: Match[];
  schedule: Schedule;
  /** Jugadores del equipo con al menos un gol, en el orden de goleadores del torneo */
  scorers: Player[];
  /** Tarjetas del equipo, más reciente primero (orden del torneo) */
  cards: Card[];
}

export function teamView(t: Tournament, teamSlug: string): TeamView | null {
  const team = t.teams.find((x) => x.slug === teamSlug);
  if (!team) return null;

  let standing: TeamView['standing'] = null;
  for (const group of t.groups) {
    const row = group.standings.find((r) => r.teamId === team.id);
    if (row) {
      standing = { row, group };
      break;
    }
  }

  const matches = t.matches.filter((m) => m.homeTeamId === team.id || m.awayTeamId === team.id);
  const players = new Map(t.players.map((p) => [p.id, p]));
  const ranked = t.scorers.map((id) => players.get(id)).filter((p): p is Player => !!p);
  // Si la vista de goleadores no incluye a alguien del equipo con goles, va al final.
  const extra = t.players
    .filter((p) => p.goals > 0 && !t.scorers.includes(p.id))
    .sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name, 'es'));
  const scorers = [...ranked, ...extra].filter((p) => p.teamId === team.id && p.goals > 0);
  const cards = t.cards.filter((c) => c.teamId === team.id);

  return { team, standing, matches, schedule: groupSchedule(matches), scorers, cards };
}

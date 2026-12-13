/**
 * Agrupación de la programación de un torneo (US3, FR-012): primero los próximos (más cercano
 * primero), luego los resultados (más reciente primero), por fecha y fase; los partidos sin
 * fecha van al final ("Fecha por confirmar").
 */
import { compareMatches } from './matches';
import type { Match } from './schema';

export interface PhaseGroup {
  phase: string | null;
  matches: Match[];
}

export interface DayGroup {
  /** YYYY-MM-DD, o null para "Fecha por confirmar" */
  date: string | null;
  phases: PhaseGroup[];
}

export interface Schedule {
  upcoming: DayGroup[];
  results: DayGroup[];
  undated: DayGroup | null;
}

function byDay(matches: Match[]): DayGroup[] {
  const days: DayGroup[] = [];
  for (const m of matches) {
    const date = m.kickoff?.date ?? null;
    let day = days.at(-1);
    if (!day || day.date !== date) {
      day = { date, phases: [] };
      days.push(day);
    }
    let phase = day.phases.find((p) => p.phase === m.phase);
    if (!phase) {
      phase = { phase: m.phase, matches: [] };
      day.phases.push(phase);
    }
    phase.matches.push(m);
  }
  return days;
}

export function groupSchedule(matches: Match[]): Schedule {
  const dated = matches.filter((m) => m.kickoff !== null);
  const upcoming = dated.filter((m) => m.status === 'scheduled').sort(compareMatches);
  // Resultados: días más recientes primero; dentro del día, por hora.
  const results = dated
    .filter((m) => m.status === 'played')
    .sort((a, b) => b.kickoff!.date.localeCompare(a.kickoff!.date) || compareMatches(a, b));
  const undatedMatches = matches.filter((m) => m.kickoff === null);
  // Sin fecha: primero los pendientes, luego los jugados.
  undatedMatches.sort((a, b) => Number(a.status === 'played') - Number(b.status === 'played'));
  return {
    upcoming: byDay(upcoming),
    results: byDay(results),
    undated: undatedMatches.length > 0 ? byDay(undatedMatches)[0]! : null,
  };
}

/**
 * Partidos (US2, data-model.md `Match`). Filas de la base de Programación del torneo, con los
 * filtros de su vista; en bases compartidas solo los partidos de equipos del torneo.
 */
import type { OfficialRow } from '../notion/official';
import { matchesFilters } from '../notion/filters';
import { ALIASES, asBoolean, asKickoff, asNumber, asRelationIds, asStrings, findProp } from '../notion/mapping';
import type { BuildContext } from './build-tournament';
import type { Match } from './schema';

const goals = (n: number | null) => (n === null || !Number.isFinite(n) ? null : Math.max(0, Math.round(n)));

export function toMatch(row: OfficialRow, ctx: Pick<BuildContext, 'teamRef'>): Match {
  const p = row.properties;
  const played = asBoolean(findProp(p, ALIASES.played_flag));
  const where = 'Partido';
  const homeW = asBoolean(findProp(p, ALIASES.homeWalkover));
  const awayW = asBoolean(findProp(p, ALIASES.awayWalkover));
  return {
    id: row.id,
    homeTeamId: ctx.teamRef(asRelationIds(findProp(p, ALIASES.homeTeam))[0], where),
    awayTeamId: ctx.teamRef(asRelationIds(findProp(p, ALIASES.awayTeam))[0], where),
    kickoff: asKickoff(findProp(p, ALIASES.kickoff)),
    phase: asStrings(findProp(p, ALIASES.phase))[0] ?? null,
    venue: asStrings(findProp(p, ALIASES.venue)).join(', ') || null,
    status: played ? 'played' : 'scheduled',
    homeGoals: played ? (goals(asNumber(findProp(p, ALIASES.homeGoals))) ?? 0) : null,
    awayGoals: played ? (goals(asNumber(findProp(p, ALIASES.awayGoals))) ?? 0) : null,
    walkover: homeW && !awayW ? 'home' : awayW && !homeW ? 'away' : null,
    stage: null,
  };
}

/** Orden cronológico; sin fecha al final; sin hora al final del día. */
export function compareMatches(a: Match, b: Match): number {
  const key = (m: Match) => (m.kickoff ? `${m.kickoff.date}T${m.kickoff.time ?? '99:99'}` : '9999');
  return key(a).localeCompare(key(b));
}

export function buildMatches(ctx: BuildContext): Match[] {
  const views = ctx.viewsOf('schedule');
  let rows: OfficialRow[];
  const stageOf = new Map<string, string | null>();
  if (views.length > 0) {
    rows = views.flatMap((v) => {
      const src = ctx.sourceOf(v);
      if (!src) {
        ctx.warn(`Programación "${v.title}": base no disponible`);
        return [];
      }
      return src.rows.filter((r) => matchesFilters(r, v.filters) && !stageOf.has(r.id) && !!stageOf.set(r.id, v.stage));
    });
  } else {
    rows = ctx.source('matches')?.rows ?? [];
  }

  const teamIds = new Set(ctx.teams.map((t) => t.id.replace(/-/g, '')));
  const ofTournament = (r: OfficialRow) =>
    [ALIASES.homeTeam, ALIASES.awayTeam].some((a) =>
      asRelationIds(findProp(r.properties, a)).some((id) => teamIds.has(id.replace(/-/g, ''))),
    );
  // En una base compartida, un partido sin ningún equipo del torneo es de otro torneo.
  const shared = rows.some((r) => !ofTournament(r) && asRelationIds(findProp(r.properties, ALIASES.homeTeam)).length > 0);
  const own = shared
    ? rows.filter(ofTournament)
    : rows;
  return own.map((r) => ({ ...toMatch(r, ctx), stage: stageOf.get(r.id) ?? null })).sort(compareMatches);
}

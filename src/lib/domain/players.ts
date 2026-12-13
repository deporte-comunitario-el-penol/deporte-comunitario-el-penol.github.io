/**
 * Jugadores, goleadores y valla menos vencida (US4, research D4; data-model.md `Player`).
 * - Jugadores: base de Jugadores, solo de equipos del torneo (bases compartidas).
 * - Goleadores / Valla: filtros de su vista; la métrica es la primera propiedad de orden de la
 *   vista (Goles / Goles en contra…). Si la vista apunta a otra base (p. ej. eventos de gol),
 *   se usa la base de Jugadores con los alias.
 */
import type { ViewDescriptor } from '../notion/discover';
import type { OfficialRow } from '../notion/official';
import { matchesFilters } from '../notion/filters';
import { ALIASES, asBoolean, asNumber, asRelationIds, asText, findProp, propById } from '../notion/mapping';
import { normalizeId, type BuildContext, type Draft, type SourceData } from './build-tournament';
import type { Player } from './schema';

const nonNeg = (n: number | null) => (n === null || !Number.isFinite(n) ? 0 : Math.max(0, Math.round(n)));
const byName = (a: Player, b: Player) => a.name.localeCompare(b.name, 'es');

interface Metric {
  view: ViewDescriptor | undefined;
  /** valor de la métrica por id de fila; undefined si no aplica */
  value(row: OfficialRow): number | null;
  /** filas incluidas por los filtros de la vista */
  includes(row: OfficialRow): boolean;
}

function metricFor(ctx: BuildContext, section: 'scorers' | 'goalkeepers', players: SourceData, aliases: readonly string[]): Metric {
  const view = ctx.viewsOf(section).find((v) => {
    const s = ctx.sourceOf(v);
    return s && normalizeId(s.id) === normalizeId(players.id);
  });
  const sortProp = view?.sort[0]?.property;
  return {
    view,
    value: (row) => {
      const p = (sortProp && propById(row.properties, sortProp)) || findProp(row.properties, aliases);
      return asNumber(p);
    },
    includes: (row) => (view ? matchesFilters(row, view.filters) : true),
  };
}

export function buildPlayers(ctx: BuildContext): Pick<Draft, 'players' | 'scorers' | 'goalkeepers'> {
  const src =
    ctx.source('players') ??
    // La base de Jugadores puede estar solo detrás de la vista de valla
    ctx.viewsOf('goalkeepers').map((v) => ctx.sourceOf(v)).find(Boolean);
  if (!src) return { players: [], scorers: [], goalkeepers: [] };

  const teamIds = new Set(ctx.teams.map((t) => normalizeId(t.id)));
  const teamOf = (r: OfficialRow) => asRelationIds(findProp(r.properties, ALIASES.playerTeam))[0];
  const rows = src.rows.filter((r) => {
    const t = teamOf(r);
    return t !== undefined && teamIds.has(normalizeId(t));
  });

  const goals = metricFor(ctx, 'scorers', src, ALIASES.goals);
  const conceded = metricFor(ctx, 'goalkeepers', src, ALIASES.goalsConceded);

  const players: Player[] = [];
  const scorerIds = new Set<string>();
  const keeperIds = new Set<string>();
  for (const r of rows) {
    const name = asText(Object.values(r.properties).find((p) => p.type === 'title') ?? findProp(r.properties, ALIASES.playerName));
    if (!name) continue;
    const isGoalkeeper = asBoolean(findProp(r.properties, ALIASES.isGoalkeeper));
    const goalsConceded = conceded.value(r);
    players.push({
      id: r.id,
      name,
      teamId: ctx.teamRef(teamOf(r), `Jugador ${name}`),
      goals: nonNeg(goals.value(r)),
      isGoalkeeper,
      goalsConceded: isGoalkeeper && goalsConceded !== null ? Math.round(goalsConceded) : null,
    });
    if (goals.includes(r)) scorerIds.add(r.id);
    if (conceded.view ? conceded.includes(r) : isGoalkeeper) keeperIds.add(r.id);
  }

  const scorers = players
    .filter((p) => scorerIds.has(p.id) && p.goals > 0)
    .sort((a, b) => b.goals - a.goals || byName(a, b))
    .map((p) => p.id);
  const goalkeepers = players
    .filter((p) => keeperIds.has(p.id) && p.isGoalkeeper)
    .sort((a, b) => (a.goalsConceded ?? Infinity) - (b.goalsConceded ?? Infinity) || byName(a, b))
    .map((p) => p.id);
  return { players, scorers, goalkeepers };
}

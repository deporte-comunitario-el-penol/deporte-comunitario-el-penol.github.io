/**
 * Posiciones (US1, research D4): una tabla por vista "Tabla de posiciones" de Notion, con sus
 * filtros y su orden, usando los valores ya calculados por Notion (PTS, PJ, DG…).
 */
import type { OfficialRow } from '../notion/official';
import { matchesFilters, sortRows, type ViewSort } from '../notion/filters';
import { ALIASES, asNumber, findProp, type Props } from '../notion/mapping';
import type { BuildContext } from './build-tournament';
import { normalizeId } from './build-tournament';
import type { Group, StandingRow } from './schema';

const int = (n: number | null) => (n === null || !Number.isFinite(n) ? 0 : Math.round(n));

/** Orden por defecto cuando no hay vista: PTS ↓, DG ↓, GF ↓, GC ↓, JL ↑. */
export function defaultSort(props: Props | undefined): ViewSort[] {
  if (!props) return [];
  const spec: Array<[readonly string[], ViewSort['direction']]> = [
    [ALIASES.points, 'descending'],
    [ALIASES.goalDiff, 'descending'],
    [ALIASES.goalsFor, 'descending'],
    [ALIASES.goalsAgainst, 'descending'],
    [ALIASES.fairPlay, 'ascending'],
  ];
  return spec.flatMap(([aliases, direction]) => {
    const p = findProp(props, aliases);
    if (!p) return [];
    let id = p.id;
    try {
      id = decodeURIComponent(p.id);
    } catch {
      /* id sin codificar */
    }
    return [{ property: id, direction }];
  });
}

export function toStandingRow(row: OfficialRow, position: number): StandingRow {
  const p = row.properties;
  const n = (aliases: readonly string[]) => int(asNumber(findProp(p, aliases)));
  const goalsFor = n(ALIASES.goalsFor);
  const goalsAgainst = n(ALIASES.goalsAgainst);
  const gdProp = findProp(p, ALIASES.goalDiff);
  const fairPlayProp = findProp(p, ALIASES.fairPlay);
  const fairPlay = fairPlayProp ? asNumber(fairPlayProp) : null;
  return {
    position,
    teamId: row.id,
    played: n(ALIASES.played),
    won: n(ALIASES.won),
    drawn: n(ALIASES.drawn),
    lost: n(ALIASES.lost),
    goalsFor,
    goalsAgainst,
    goalDiff: gdProp ? int(asNumber(gdProp)) : goalsFor - goalsAgainst,
    points: n(ALIASES.points),
    fairPlay: fairPlay === null ? null : Math.round(fairPlay),
  };
}

export function buildStandings(ctx: BuildContext): Group[] {
  const known = new Set(ctx.teams.map((t) => normalizeId(t.id)));
  const onlyKnown = (rows: OfficialRow[]) => rows.filter((r) => known.has(normalizeId(r.id)));
  const views = ctx.viewsOf('standings');

  if (views.length === 0) {
    // Sin vista: una tabla por grupo de Team.group (o una sola), con el orden por defecto.
    const src = ctx.source('teams');
    if (!src) return [];
    const rows = onlyKnown(src.rows);
    const sorted = sortRows(rows, defaultSort(rows[0]?.properties));
    const names = [...new Set(ctx.teams.map((t) => t.group))].sort((a, b) => String(a).localeCompare(String(b), 'es'));
    const groupOf = new Map(ctx.teams.map((t) => [normalizeId(t.id), t.group]));
    return names.map((name) => ({
      stage: null,
      name: name === null ? null : names.length > 1 ? `Grupo ${name}` : null,
      standings: sorted.filter((r) => groupOf.get(normalizeId(r.id)) === name).map((r, i) => toStandingRow(r, i + 1)),
    }));
  }

  return views.flatMap((view) => {
    const src = ctx.sourceOf(view);
    if (!src) {
      ctx.warn(`Tabla de posiciones "${view.groupLabel ?? view.title}": base no disponible`);
      return [];
    }
    const rows = onlyKnown(src.rows.filter((r) => matchesFilters(r, view.filters)));
    const sort = view.sort.length > 0 ? view.sort : defaultSort(rows[0]?.properties);
    return [{ stage: view.stage, name: view.groupLabel, standings: sortRows(rows, sort).map((r, i) => toStandingRow(r, i + 1)) }];
  });
}

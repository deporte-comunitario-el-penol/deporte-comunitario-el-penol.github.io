/**
 * Ensamblado de un torneo: descriptor (sitio publicado) + filas (API oficial) → Tournament.
 * Base de T018: identificación de bases, equipos, referencias, secciones y estado.
 * Posiciones, partidos, jugadores y tarjetas se conectan como pasos (US1, US2, US4).
 */
import type { TournamentDescriptor, ViewDescriptor } from '../notion/discover';
import type { OfficialRow } from '../notion/official';
import { classifyByNames, type SourceKind } from '../notion/classify';
import { matchesFilters } from '../notion/filters';
import { ALIASES, asNumber, asStrings, asText, findProp, type Props } from '../notion/mapping';
import { SlugRegistry } from '../slug';
import { buildStandings } from './standings';
import { buildMatches } from './matches';
import { buildPlayers } from './players';
import { buildCards } from './cards';
import {
  SectionKeySchema,
  type Card,
  type Group,
  type Issue,
  type Match,
  type Player,
  type SectionKey,
  type Team,
  type Tournament,
} from './schema';

export interface SourceData {
  id: string;
  /** Esquema oficial: nombre → { id, type } */
  properties: Record<string, { id: string; type: string }>;
  rows: OfficialRow[];
}

export const normalizeId = (id: string) => id.replace(/-/g, '').toLowerCase();

export class BlockingError extends Error {}

export interface BuildContext {
  descriptor: TournamentDescriptor;
  source(kind: SourceKind): SourceData | undefined;
  viewsOf(section: ViewDescriptor['section']): ViewDescriptor[];
  sourceOf(view: ViewDescriptor): SourceData | undefined;
  teams: Team[];
  /** Devuelve el id si el equipo existe en el torneo; si no, null y registra un warning. */
  teamRef(id: string | undefined, where: string): string | null;
  warn(message: string): void;
}

export interface Draft {
  groups: Group[];
  matches: Match[];
  players: Player[];
  scorers: string[];
  goalkeepers: string[];
  cards: Card[];
}

/** Pasos de extensión; cada historia de usuario aporta el suyo. */
export interface BuildSteps {
  standings(ctx: BuildContext): Group[];
  matches(ctx: BuildContext): Match[];
  players(ctx: BuildContext): Pick<Draft, 'players' | 'scorers' | 'goalkeepers'>;
  cards(ctx: BuildContext, draft: Draft): Card[];
}

export const defaultSteps: BuildSteps = {
  standings: buildStandings,
  matches: buildMatches,
  players: buildPlayers,
  cards: buildCards,
};

export interface BuildInput {
  descriptor: TournamentDescriptor;
  slug: string;
  sources: Map<string, SourceData>;
  updatedAt: string;
  regulationUrl?: string | null;
  info?: Tournament['info'];
  steps?: Partial<BuildSteps>;
}

export interface BuildResult {
  tournament: Tournament;
  issues: Issue[];
}

const nonNegInt = (n: number | null) => (n === null || !Number.isFinite(n) ? 0 : Math.max(0, Math.round(n)));

function titleProp(props: Props) {
  return Object.values(props).find((p) => p.type === 'title');
}

/** Lanza BlockingError si el torneo no puede ensamblarse con datos actuales. */
export function buildTournament(input: BuildInput): BuildResult {
  const { descriptor } = input;
  const steps: BuildSteps = { ...defaultSteps, ...input.steps };
  const issues: Issue[] = descriptor.warnings.map((message) => ({
    tournament: descriptor.name,
    severity: 'warning' as const,
    message,
  }));
  const warn = (message: string) => issues.push({ tournament: descriptor.name, severity: 'warning', message });

  const sourceOf = (v: ViewDescriptor) => input.sources.get(normalizeId(v.collectionId));
  const kinds = new Map<string, SourceKind>();
  for (const v of descriptor.views) {
    const s = sourceOf(v);
    if (s && !kinds.has(normalizeId(s.id))) kinds.set(normalizeId(s.id), classifyByNames(Object.keys(s.properties)));
  }
  const source = (kind: SourceKind) => {
    for (const [id, k] of kinds) if (k === kind) return input.sources.get(id);
    return undefined;
  };
  const viewsOf = (section: ViewDescriptor['section']) => descriptor.views.filter((v) => v.section === section);

  // Equipos: base de las vistas de posiciones (o la primera base clasificada como equipos).
  const standingsViews = viewsOf('standings');
  const teamsSource = (standingsViews[0] && sourceOf(standingsViews[0])) ?? source('teams');
  if (!teamsSource) throw new BlockingError('No se encontró la base de Equipos');

  // En bases compartidas, el torneo son las filas que pasan algún filtro de sus vistas de posiciones.
  const teamRows = standingsViews.length
    ? teamsSource.rows.filter((r) => standingsViews.some((v) => matchesFilters(r, v.filters)))
    : teamsSource.rows;
  if (teamRows.length > 0 && teamRows.every((r) => asNumber(findProp(r.properties, ALIASES.points)) === null)) {
    throw new BlockingError('La columna PTS no es numérica');
  }

  const slugs = new SlugRegistry();
  const teams: Team[] = [];
  for (const r of teamRows) {
    const name = asText(titleProp(r.properties) ?? findProp(r.properties, ALIASES.teamName));
    if (!name) {
      warn('Equipo sin nombre; se omite');
      continue;
    }
    teams.push({
      id: r.id,
      slug: slugs.take(name, 'equipo'),
      name,
      group: asStrings(findProp(r.properties, ALIASES.teamGroup))[0] ?? null,
      cards: {
        yellow: nonNegInt(asNumber(findProp(r.properties, ALIASES.yellowCount))),
        blue: nonNegInt(asNumber(findProp(r.properties, ALIASES.blueCount))),
        red: nonNegInt(asNumber(findProp(r.properties, ALIASES.redCount))),
      },
    });
  }
  const teamIds = new Set(teams.map((t) => normalizeId(t.id)));
  const byNorm = new Map(teams.map((t) => [normalizeId(t.id), t.id]));

  const ctx: BuildContext = {
    descriptor,
    source,
    viewsOf,
    sourceOf,
    teams,
    warn,
    teamRef(id, where) {
      if (!id) return null;
      if (teamIds.has(normalizeId(id))) return byNorm.get(normalizeId(id)) ?? id;
      warn(`${where}: referencia a un equipo que no está en el torneo`);
      return null;
    },
  };

  const draft: Draft = { groups: [], matches: [], players: [], scorers: [], goalkeepers: [], cards: [] };
  draft.groups = steps.standings(ctx);
  draft.matches = steps.matches(ctx);
  Object.assign(draft, steps.players(ctx));
  draft.cards = steps.cards(ctx, draft);

  const regulationUrl = input.regulationUrl ?? null;
  const present: Record<SectionKey, boolean> = {
    standings: draft.groups.some((g) => g.standings.length > 0),
    schedule: draft.matches.length > 0,
    scorers: draft.scorers.length > 0,
    goalkeepers: draft.goalkeepers.length > 0,
    cards: draft.cards.length > 0 || teams.some((t) => t.cards.yellow + t.cards.blue + t.cards.red > 0),
    regulation: regulationUrl !== null,
  };
  const sections = SectionKeySchema.options.filter((k) => present[k]);

  const tournament: Tournament = {
    id: descriptor.id,
    slug: input.slug,
    name: descriptor.name,
    discipline: descriptor.disciplineLabel,
    status: teams.length === 0 && draft.matches.length === 0 ? 'empty' : 'ok',
    updatedAt: input.updatedAt,
    regulationUrl,
    info: input.info ?? null,
    sections,
    groups: draft.groups,
    teams,
    matches: draft.matches,
    scorers: draft.scorers,
    goalkeepers: draft.goalkeepers,
    players: draft.players,
    cards: draft.cards,
  };
  return { tournament, issues };
}

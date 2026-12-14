/**
 * Esquemas Zod del snapshot: fuente normativa del contrato capa de datos ↔ UI.
 * Ver specs/001-torneos-web-pwa/data-model.md y contracts/snapshot.md.
 */
import { z } from 'zod';

export const SCHEMA_VERSION = 2;

const int = z.number().int();
const nonNegInt = int.min(0);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const hhmm = z.string().regex(/^\d{2}:\d{2}$/);

// ---------- Contenido libre (data-model: ContentSection, ContentBlock)

export const RichTextSchema = z.array(
  z.object({
    text: z.string(),
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    underline: z.boolean().optional(),
    strike: z.boolean().optional(),
    code: z.boolean().optional(),
    href: z.string().optional(),
  }),
);
export type RichText = z.infer<typeof RichTextSchema>;

export type ContentBlock =
  | { type: 'heading'; level: 2 | 3 | 4; text: RichText }
  | { type: 'paragraph'; text: RichText }
  | { type: 'list'; ordered: boolean; items: Array<{ text: RichText; children?: ContentBlock[] }> }
  | {
      type: 'image';
      src: string;
      alt: string;
      caption: RichText | null;
      width: number;
      height: number;
    }
  | { type: 'callout'; icon: string | null; children: ContentBlock[] }
  | { type: 'quote'; text: RichText }
  | { type: 'divider' }
  | { type: 'link'; url: string; title: string | null; description: string | null }
  | {
      type: 'video';
      url: string;
      provider: 'youtube' | 'facebook' | 'other';
      embedUrl: string | null;
    }
  | { type: 'file'; src: string; name: string; size: number | null }
  | { type: 'columns'; columns: ContentBlock[][] };

export const ContentBlockSchema: z.ZodType<ContentBlock> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.object({ type: z.literal('heading'), level: z.union([z.literal(2), z.literal(3), z.literal(4)]), text: RichTextSchema }),
    z.object({ type: z.literal('paragraph'), text: RichTextSchema }),
    z.object({
      type: z.literal('list'),
      ordered: z.boolean(),
      items: z.array(z.object({ text: RichTextSchema, children: z.array(ContentBlockSchema).optional() })),
    }),
    z.object({
      type: z.literal('image'),
      src: z.string(),
      alt: z.string().min(1),
      caption: RichTextSchema.nullable(),
      width: z.number().positive(),
      height: z.number().positive(),
    }),
    z.object({ type: z.literal('callout'), icon: z.string().nullable(), children: z.array(ContentBlockSchema) }),
    z.object({ type: z.literal('quote'), text: RichTextSchema }),
    z.object({ type: z.literal('divider') }),
    z.object({ type: z.literal('link'), url: z.string(), title: z.string().nullable(), description: z.string().nullable() }),
    z.object({
      type: z.literal('video'),
      url: z.string(),
      provider: z.enum(['youtube', 'facebook', 'other']),
      embedUrl: z.string().nullable(),
    }),
    z.object({ type: z.literal('file'), src: z.string(), name: z.string(), size: z.number().nullable() }),
    z.object({ type: z.literal('columns'), columns: z.array(z.array(ContentBlockSchema)) }),
  ]),
);

export const ContentSectionSchema = z.object({
  id: z.string(),
  title: z.string().nullable(),
  slug: z.string().min(1),
  kind: z.enum(['news', 'sponsors', 'generic']),
  blocks: z.array(ContentBlockSchema).min(1),
});
export type ContentSection = z.infer<typeof ContentSectionSchema>;

// ---------- Deportivo

export const StandingRowSchema = z.object({
  position: int.min(1),
  teamId: z.string(),
  played: int,
  won: int,
  drawn: int,
  lost: int,
  goalsFor: int,
  goalsAgainst: int,
  goalDiff: int,
  points: int,
  fairPlay: int.nullable(),
});
export type StandingRow = z.infer<typeof StandingRowSchema>;

export const GroupSchema = z.object({
  /** Etapa del torneo ("Segunda Ronda", "Torneo A") o null */
  stage: z.string().nullable(),
  name: z.string().nullable(),
  standings: z.array(StandingRowSchema),
});
export type Group = z.infer<typeof GroupSchema>;

export const TeamSchema = z.object({
  id: z.string(),
  slug: z.string().min(1),
  name: z.string().min(1),
  group: z.string().nullable(),
  cards: z.object({ yellow: nonNegInt, blue: nonNegInt, red: nonNegInt }),
});
export type Team = z.infer<typeof TeamSchema>;

export const MatchSchema = z
  .object({
    id: z.string(),
    homeTeamId: z.string().nullable(),
    awayTeamId: z.string().nullable(),
    kickoff: z.object({ date: isoDate, time: hhmm.nullable() }).nullable(),
    phase: z.string().nullable(),
    /** Cancha o escenario (`Cancha`); opcional en Notion. Default para snapshots anteriores. */
    venue: z.string().nullable().default(null),
    status: z.enum(['scheduled', 'played']),
    homeGoals: nonNegInt.nullable(),
    awayGoals: nonNegInt.nullable(),
    walkover: z.enum(['home', 'away']).nullable(),
    /** Etapa ("Torneo A") de la vista que lo incluye; null si el torneo no se divide */
    stage: z.string().nullable(),
  })
  .refine((m) => m.status === 'played' || (m.homeGoals === null && m.awayGoals === null), {
    message: 'Un partido no jugado no puede tener goles',
  });
export type Match = z.infer<typeof MatchSchema>;

export const PlayerSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  teamId: z.string().nullable(),
  goals: nonNegInt,
  isGoalkeeper: z.boolean(),
  goalsConceded: int.nullable(),
  /** Etapa de la vista de goleadores/valla que lo incluye; null si no aplica */
  stage: z.string().nullable(),
});
export type Player = z.infer<typeof PlayerSchema>;

export const CardSchema = z.object({
  id: z.string(),
  type: z.enum(['yellow', 'blue', 'red']),
  playerId: z.string().nullable(),
  teamId: z.string().nullable(),
  matchId: z.string().nullable(),
  /** Nota pública del administrador (p. ej. "6 FECHAS DE EXPULSION"); default para snapshots anteriores */
  note: z.string().nullable().default(null),
  /** Etapa de la vista de tarjetas que la incluye; null si no aplica */
  stage: z.string().nullable(),
});
export type Card = z.infer<typeof CardSchema>;

export const SectionKeySchema = z.enum([
  'standings',
  'schedule',
  'scorers',
  'goalkeepers',
  'cards',
  'regulation',
]);
export type SectionKey = z.infer<typeof SectionKeySchema>;

export const TournamentSchema = z.object({
  id: z.string(),
  slug: z.string().min(1),
  name: z.string().min(1),
  discipline: z.string().min(1),
  status: z.enum(['ok', 'stale', 'empty']),
  updatedAt: z.string(),
  regulationUrl: z.string().nullable(),
  info: ContentSectionSchema.nullable(),
  sections: z.array(SectionKeySchema),
  groups: z.array(GroupSchema),
  teams: z.array(TeamSchema),
  matches: z.array(MatchSchema),
  /** Métrica de goleadores ordenada (ids de jugadores) según la vista de Notion. */
  scorers: z.array(z.string()),
  /** Arqueros ordenados (ids de jugadores) según la vista de Notion. */
  goalkeepers: z.array(z.string()),
  players: z.array(PlayerSchema),
  cards: z.array(CardSchema),
});
export type Tournament = z.infer<typeof TournamentSchema>;

export const DisciplineSchema = z.object({
  slug: z.string().min(1),
  label: z.string().min(1),
  tournaments: z.array(z.string()),
});
export type Discipline = z.infer<typeof DisciplineSchema>;

export const IssueSchema = z.object({
  tournament: z.string().nullable(),
  severity: z.enum(['error', 'warning']),
  message: z.string(),
});
export type Issue = z.infer<typeof IssueSchema>;

export const SnapshotSchema = z
  .object({
    meta: z.object({
      schemaVersion: z.literal(SCHEMA_VERSION),
      generatedAt: z.string(),
      issues: z.array(IssueSchema),
    }),
    home: z.object({ sections: z.array(ContentSectionSchema) }),
    disciplines: z.array(DisciplineSchema),
    tournaments: z.array(TournamentSchema),
  })
  .superRefine((snap, ctx) => {
    const slugs = new Set<string>();
    for (const t of snap.tournaments) {
      if (slugs.has(t.slug)) ctx.addIssue({ code: 'custom', message: `Slug de torneo duplicado: ${t.slug}` });
      slugs.add(t.slug);
      const teamSlugs = new Set<string>();
      for (const team of t.teams) {
        if (teamSlugs.has(team.slug)) {
          ctx.addIssue({ code: 'custom', message: `Slug de equipo duplicado en ${t.slug}: ${team.slug}` });
        }
        teamSlugs.add(team.slug);
      }
    }
    const sectionSlugs = new Set<string>();
    for (const s of snap.home.sections) {
      if (sectionSlugs.has(s.slug)) ctx.addIssue({ code: 'custom', message: `Ancla duplicada: ${s.slug}` });
      sectionSlugs.add(s.slug);
    }
  });
export type Snapshot = z.infer<typeof SnapshotSchema>;

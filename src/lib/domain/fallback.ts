/**
 * Respaldo por torneo (research D10, D15; FR-024).
 * - Un torneo que falló reutiliza su versión del snapshot anterior, marcada `stale`.
 * - Sin snapshot anterior compatible → se publica `empty` con un issue.
 * - Solo se procesan torneos del descubrimiento actual: nunca se revive uno quitado de la portada.
 */
import { SCHEMA_VERSION, SnapshotSchema, type Issue, type Snapshot, type Tournament } from './schema';

export type Outcome =
  | { kind: 'ok'; tournament: Tournament; issues: Issue[] }
  | { kind: 'failed'; id: string; name: string; slug: string; discipline: string; error: string };

export interface FallbackResult {
  tournaments: Tournament[];
  issues: Issue[];
}

/** Valida el snapshot anterior; devuelve null (con motivo) si no es reutilizable. */
export function readPrevious(raw: unknown): { snapshot: Snapshot | null; reason: string | null } {
  if (raw == null) return { snapshot: null, reason: null };
  const version = (raw as { meta?: { schemaVersion?: unknown } }).meta?.schemaVersion;
  if (version !== SCHEMA_VERSION) {
    return { snapshot: null, reason: `Snapshot anterior con schemaVersion ${String(version)}; no se reutiliza` };
  }
  const parsed = SnapshotSchema.safeParse(raw);
  if (!parsed.success) return { snapshot: null, reason: 'Snapshot anterior inválido; no se reutiliza' };
  return { snapshot: parsed.data, reason: null };
}

const norm = (id: string) => id.replace(/-/g, '').toLowerCase();

export function applyFallback(outcomes: Outcome[], previousRaw: unknown, now: string): FallbackResult {
  const { snapshot, reason } = readPrevious(previousRaw);
  const issues: Issue[] = [];
  if (reason) issues.push({ tournament: null, severity: 'warning', message: reason });
  const previous = new Map((snapshot?.tournaments ?? []).map((t) => [norm(t.id), t]));

  const tournaments = outcomes.map((o): Tournament => {
    if (o.kind === 'ok') {
      issues.push(...o.issues);
      return o.tournament;
    }
    const prev = previous.get(norm(o.id));
    if (prev) {
      issues.push({
        tournament: o.name,
        severity: 'error',
        message: `${o.error}. Se muestran los últimos datos conocidos.`,
      });
      return { ...prev, slug: o.slug, name: o.name, discipline: o.discipline, status: 'stale' };
    }
    issues.push({ tournament: o.name, severity: 'error', message: `${o.error}. Sin datos anteriores.` });
    return {
      id: o.id,
      slug: o.slug,
      name: o.name,
      discipline: o.discipline,
      status: 'empty',
      updatedAt: now,
      regulationUrl: null,
      info: null,
      sections: [],
      groups: [],
      teams: [],
      matches: [],
      scorers: [],
      goalkeepers: [],
      players: [],
      cards: [],
    };
  });
  return { tournaments, issues };
}

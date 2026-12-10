/**
 * Cargador del snapshot para las páginas (solo en build).
 * Lee src/data/snapshot.json, o el fixture si SNAPSHOT=fixture, y lo valida con Zod.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SnapshotSchema, type Snapshot, type Team, type Tournament } from './domain/schema';

export const FIXTURE_PATH = 'tests/fixtures/snapshot.sample.json';
export const SNAPSHOT_PATH = 'src/data/snapshot.json';

let cache: { path: string; snapshot: Snapshot } | null = null;

function snapshotPath(): string {
  return process.env.SNAPSHOT === 'fixture' ? FIXTURE_PATH : SNAPSHOT_PATH;
}

export function getSnapshot(): Snapshot {
  const path = snapshotPath();
  if (cache?.path === path) return cache.snapshot;
  let raw: string;
  try {
    raw = readFileSync(join(process.cwd(), path), 'utf8');
  } catch {
    throw new Error(`No existe ${path}. Ejecuta "npm run fetch-data" o usa SNAPSHOT=fixture.`);
  }
  const parsed = SnapshotSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) throw new Error(`Snapshot inválido (${path}): ${parsed.error.message}`);
  cache = { path, snapshot: parsed.data };
  return parsed.data;
}

export const getTournaments = (): Tournament[] => getSnapshot().tournaments;
export const getDisciplines = () => getSnapshot().disciplines;
export const getHome = () => getSnapshot().home;
export const getMeta = () => getSnapshot().meta;

export function getTournament(slug: string): Tournament | undefined {
  return getTournaments().find((t) => t.slug === slug);
}

export function getTeam(tournament: Tournament, teamSlug: string): Team | undefined {
  return tournament.teams.find((t) => t.slug === teamSlug);
}

/** Mapa id → equipo de un torneo, para resolver referencias en la UI. */
export function teamsById(tournament: Tournament): Map<string, Team> {
  return new Map(tournament.teams.map((t) => [t.id, t]));
}

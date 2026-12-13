import { describe, expect, it } from 'vitest';
import { applyFallback, readPrevious, type Outcome } from '@/lib/domain/fallback';
import { SCHEMA_VERSION, type Snapshot, type Tournament } from '@/lib/domain/schema';

const NOW = '2026-12-10T12:00:00Z';

function tournament(id: string, slug: string, extra: Partial<Tournament> = {}): Tournament {
  return {
    id,
    slug,
    name: `Torneo ${slug}`,
    discipline: 'Fútbol',
    status: 'ok',
    updatedAt: '2026-12-09T12:00:00Z',
    regulationUrl: null,
    info: null,
    sections: ['standings'],
    groups: [{ stage: null, name: null, standings: [] }],
    teams: [{ id: 't1', slug: 'equipo', name: 'Equipo', group: null, cards: { yellow: 0, blue: 0, red: 0 } }],
    matches: [],
    scorers: [],
    goalkeepers: [],
    players: [],
    cards: [],
    ...extra,
  };
}

const previous = (tournaments: Tournament[], schemaVersion: number = SCHEMA_VERSION): Snapshot =>
  ({
    meta: { schemaVersion, generatedAt: '2026-12-09T12:00:00Z', issues: [] },
    home: { sections: [] },
    disciplines: [],
    tournaments,
  }) as Snapshot;

const failed = (id: string, slug: string): Outcome => ({
  kind: 'failed',
  id,
  slug,
  name: `Torneo ${slug}`,
  discipline: 'Fútbol',
  error: 'No se encontró la base de Equipos',
});

describe('applyFallback', () => {
  it('torneo con error bloqueante reutiliza el anterior como stale', () => {
    const r = applyFallback([failed('aa-1', 'veredal')], previous([tournament('aa1', 'veredal')]), NOW);
    expect(r.tournaments[0]!.status).toBe('stale');
    expect(r.tournaments[0]!.teams.length).toBe(1);
    expect(r.tournaments[0]!.updatedAt).toBe('2026-12-09T12:00:00Z');
    expect(r.issues[0]).toMatchObject({ severity: 'error', tournament: 'Torneo veredal' });
  });

  it('sin snapshot anterior → empty + issue', () => {
    const r = applyFallback([failed('aa1', 'veredal')], null, NOW);
    expect(r.tournaments[0]!.status).toBe('empty');
    expect(r.tournaments[0]!.updatedAt).toBe(NOW);
    expect(r.issues[0]!.message).toMatch(/Sin datos anteriores/);
  });

  it('schemaVersion distinta → no reutiliza', () => {
    const r = applyFallback([failed('aa1', 'veredal')], previous([tournament('aa1', 'veredal')], 999), NOW);
    expect(r.tournaments[0]!.status).toBe('empty');
    expect(r.issues.some((i) => /schemaVersion 999/.test(i.message))).toBe(true);
  });

  it('un torneo quitado de la portada NO se revive', () => {
    const ok: Outcome = { kind: 'ok', tournament: tournament('bb1', 'gremios'), issues: [] };
    const r = applyFallback([ok], previous([tournament('aa1', 'veredal'), tournament('bb1', 'gremios')]), NOW);
    expect(r.tournaments.map((t) => t.slug)).toEqual(['gremios']);
  });

  it('los torneos ok pasan tal cual con sus issues', () => {
    const ok: Outcome = {
      kind: 'ok',
      tournament: tournament('bb1', 'gremios'),
      issues: [{ tournament: 'Torneo gremios', severity: 'warning', message: 'x' }],
    };
    const r = applyFallback([ok], null, NOW);
    expect(r.tournaments[0]!.status).toBe('ok');
    expect(r.issues).toHaveLength(1);
  });
});

describe('readPrevious', () => {
  it('rechaza snapshots inválidos', () => {
    expect(readPrevious({ meta: { schemaVersion: SCHEMA_VERSION } }).snapshot).toBeNull();
    expect(readPrevious(undefined)).toEqual({ snapshot: null, reason: null });
  });
});

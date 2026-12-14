import { describe, expect, it } from 'vitest';
import { describeTournament } from '@/lib/notion/discover';
import type { RecordMap } from '@/lib/notion/public-site';
import { buildTournament, normalizeId, type SourceData } from '@/lib/domain/build-tournament';
import { toMatch, compareMatches } from '@/lib/domain/matches';
import { MatchSchema } from '@/lib/domain/schema';
import type { OfficialRow } from '@/lib/notion/official';
import veredalPage from '../fixtures/notion/public-veredal.json';
import equipos from '../fixtures/notion/official-veredal-equipos.json';
import programacion from '../fixtures/notion/official-veredal-programacion.json';

const VEREDAL = 'd6496e91-bc55-4939-934c-a68300b4a89c';
type Fx = { dataSource: { id: string; properties: SourceData['properties'] }; rows: unknown[] };
const toSource = (f: Fx): SourceData =>
  structuredClone({
    id: f.dataSource.id,
    properties: f.dataSource.properties,
    rows: f.rows as OfficialRow[],
  });

const ctx = { teamRef: (id: string | undefined) => id ?? null };
const rel = (ids: string[]) => ({ id: 'r', type: 'relation', relation: ids.map((id) => ({ id })) });
const num = (n: number | null) => ({ id: 'n', type: 'number', number: n });
const check = (v: boolean) => ({ id: 'c', type: 'checkbox', checkbox: v });
function row(over: Record<string, unknown> = {}): OfficialRow {
  return {
    id: 'm',
    properties: {
      'Equipo 1': rel(['a']),
      'Equipo 2': rel(['b']),
      'Equipo 1 Goles': num(2),
      'Equipo 2 Goles': num(1),
      Jugado: check(true),
      'Por W Equipo 1': check(false),
      'Por W Equipo 2': check(false),
      Date: { id: 'd', type: 'date', date: { start: '2026-12-06T21:00:00.000-05:00', end: null } },
      'Fase del torneo': { id: 'f', type: 'select', select: { name: 'Fase 1' } },
      ...over,
    } as OfficialRow['properties'],
  };
}

describe('toMatch', () => {
  it('partido jugado con hora de Bogotá y fase', () => {
    const m = toMatch(row(), ctx);
    expect(m).toMatchObject({
      homeTeamId: 'a',
      awayTeamId: 'b',
      kickoff: { date: '2026-12-06', time: '21:00' },
      phase: 'Fase 1',
      status: 'played',
      homeGoals: 2,
      awayGoals: 1,
      walkover: null,
    });
    expect(() => MatchSchema.parse(m)).not.toThrow();
  });

  it('cancha: select de Notion; vacía u omitida → null', () => {
    expect(toMatch(row(), ctx).venue).toBeNull();
    expect(
      toMatch(row({ Cancha: { id: 'c', type: 'select', select: { name: 'Cancha 2' } } }), ctx)
        .venue,
    ).toBe('Cancha 2');
    expect(
      toMatch(row({ Cancha: { id: 'c', type: 'select', select: null } }), ctx).venue,
    ).toBeNull();
    expect(
      toMatch(
        row({
          Cancha: {
            id: 'c',
            type: 'multi_select',
            multi_select: [{ name: 'Cancha 1' }, { name: 'Cancha 3' }],
          },
        }),
        ctx,
      ).venue,
    ).toBe('Cancha 1, Cancha 3');
  });

  it('snapshots anteriores sin cancha siguen siendo válidos', () => {
    const old: Partial<ReturnType<typeof toMatch>> = toMatch(row(), ctx);
    delete old.venue;
    expect(MatchSchema.parse(old).venue).toBeNull();
  });

  it('no jugado → sin goles aunque Notion tenga números', () => {
    const m = toMatch(row({ Jugado: check(false) }), ctx);
    expect(m.status).toBe('scheduled');
    expect(m.homeGoals).toBeNull();
    expect(m.awayGoals).toBeNull();
  });

  it('fecha sin hora → time null; sin fecha → kickoff null', () => {
    expect(
      toMatch(
        row({
          Fecha: undefined,
          Date: { id: 'd', type: 'date', date: { start: '2026-12-13', end: null } },
        }),
        ctx,
      ).kickoff,
    ).toEqual({
      date: '2026-12-13',
      time: null,
    });
    expect(toMatch(row({ Date: { id: 'd', type: 'date', date: null } }), ctx).kickoff).toBeNull();
  });

  it('por W y relaciones vacías', () => {
    expect(toMatch(row({ 'Por W Equipo 2': check(true) }), ctx).walkover).toBe('away');
    expect(toMatch(row({ 'Por W Equipo 1': check(true) }), ctx).walkover).toBe('home');
    const tbd = toMatch(
      row({ 'Equipo 1': rel([]), 'Equipo 2': rel([]), Jugado: check(false) }),
      ctx,
    );
    expect(tbd.homeTeamId).toBeNull();
    expect(tbd.awayTeamId).toBeNull();
  });

  it('orden: cronológico, sin hora al final del día, sin fecha al final', () => {
    const a = toMatch(
      row({ Date: { id: 'd', type: 'date', date: { start: '2026-12-13', end: null } } }),
      ctx,
    );
    const b = toMatch(
      row({
        Date: { id: 'd', type: 'date', date: { start: '2026-12-13T15:00:00-05:00', end: null } },
      }),
      ctx,
    );
    const c = toMatch(row({ Date: { id: 'd', type: 'date', date: null } }), ctx);
    expect([c, a, b].sort(compareMatches)).toEqual([b, a, c]);
  });
});

describe('buildMatches (datos reales Veredal)', () => {
  it('todos los partidos de la vista, con equipos del torneo', () => {
    const descriptor = describeTournament(
      structuredClone(veredalPage) as unknown as RecordMap,
      VEREDAL,
      'Torneo Veredal',
      'Fútbol',
    ).descriptor;
    const sources = new Map(
      [equipos, programacion].map((f) => [normalizeId((f as Fx).dataSource.id), toSource(f as Fx)]),
    );
    const { tournament, issues } = buildTournament({
      descriptor,
      slug: 'v',
      updatedAt: '2026-12-13T12:00:00Z',
      sources,
    });
    expect(tournament.matches.length).toBe(programacion.rows.length);
    expect(tournament.sections).toContain('schedule');
    const ids = new Set(tournament.teams.map((t) => t.id));
    for (const m of tournament.matches) {
      if (m.homeTeamId) expect(ids.has(m.homeTeamId)).toBe(true);
    }
    expect(issues.filter((i) => /equipo que no está/.test(i.message))).toEqual([]);
  });
});

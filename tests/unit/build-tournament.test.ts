import { describe, expect, it } from 'vitest';
import { describeTournament } from '@/lib/notion/discover';
import type { RecordMap } from '@/lib/notion/public-site';
import {
  buildTournament,
  BlockingError,
  normalizeId,
  type SourceData,
} from '@/lib/domain/build-tournament';
import { TournamentSchema } from '@/lib/domain/schema';
import { matchesFilters } from '@/lib/notion/filters';
import type { OfficialRow } from '@/lib/notion/official';
import veredalPage from '../fixtures/notion/public-veredal.json';
import gremiosPage from '../fixtures/notion/public-gremios.json';
import equipos from '../fixtures/notion/official-veredal-equipos.json';
import programacion from '../fixtures/notion/official-veredal-programacion.json';
import jugadores from '../fixtures/notion/official-veredal-jugadores.json';
import tarjetas from '../fixtures/notion/official-veredal-tarjetas.json';
import f7 from '../fixtures/notion/official-f7-equipos.json';

const VEREDAL = 'd6496e91-bc55-4939-934c-a68300b4a89c';
const GREMIOS = '7a54cc91-4730-4b2b-8a43-026dfb41bd24';
type Fx = { dataSource: { id: string; properties: SourceData['properties'] }; rows: unknown[] };
const toSource = (f: Fx): SourceData => structuredClone({ id: f.dataSource.id, properties: f.dataSource.properties, rows: f.rows as OfficialRow[] });
const sourcesOf = (...fx: Fx[]) => new Map(fx.map((f) => [normalizeId(f.dataSource.id), toSource(f)]));

const veredal = () => describeTournament(structuredClone(veredalPage) as unknown as RecordMap, VEREDAL, 'Torneo Veredal', 'Fútbol').descriptor;
const gremios = () => describeTournament(structuredClone(gremiosPage) as unknown as RecordMap, GREMIOS, 'Torneo Gremios', 'Fútbol 7').descriptor;
const base = { slug: 'torneo', updatedAt: '2026-12-10T12:00:00Z' };

describe('buildTournament (datos reales)', () => {
  it('Veredal: equipos con slug único, grupo y estado ok; valida con el esquema', () => {
    const { tournament } = buildTournament({ ...base, descriptor: veredal(), sources: sourcesOf(equipos, programacion, jugadores, tarjetas) });
    expect(tournament.teams.length).toBe(equipos.rows.length);
    expect(new Set(tournament.teams.map((t) => t.slug)).size).toBe(tournament.teams.length);
    expect(new Set(tournament.teams.map((t) => t.group))).toEqual(new Set(['A', 'B', 'C']));
    expect(tournament.status).toBe('ok');
    expect(() => TournamentSchema.parse(tournament)).not.toThrow();
  });

  it('Gremios: en la base compartida solo entran los equipos del torneo', () => {
    const { tournament } = buildTournament({ ...base, descriptor: gremios(), sources: sourcesOf(f7) });
    const view = gremios().views.find((v) => v.section === 'standings')!;
    const expected = (f7.rows as OfficialRow[]).filter((r) => matchesFilters(r, view.filters)).length;
    expect(tournament.teams.length).toBe(expected);
    expect(tournament.teams.length).toBeLessThan(f7.rows.length);
  });

  it('secciones: reglamento solo si hay URL, en el orden canónico', () => {
    const withReg = buildTournament({ ...base, descriptor: veredal(), sources: sourcesOf(equipos), regulationUrl: '/media/x.pdf' });
    expect(withReg.tournament.sections.at(-1)).toBe('regulation');
    const without = buildTournament({ ...base, descriptor: veredal(), sources: sourcesOf(equipos) });
    expect(without.tournament.sections).not.toContain('regulation');
  });
});

describe('errores bloqueantes y estado', () => {
  it('sin base de Equipos → BlockingError', () => {
    expect(() => buildTournament({ ...base, descriptor: veredal(), sources: new Map() })).toThrow(BlockingError);
  });

  it('PTS no numérico → BlockingError', () => {
    const src = toSource(equipos as Fx);
    for (const r of src.rows) r.properties['PTS'] = { id: 'vugL', type: 'formula', formula: { type: 'string', string: 'x' } };
    expect(() =>
      buildTournament({ ...base, descriptor: veredal(), sources: new Map([[normalizeId(src.id), src]]) }),
    ).toThrow(/PTS/);
  });

  it('sin equipos ni partidos → empty', () => {
    const src = toSource(equipos as Fx);
    src.rows = [];
    const { tournament } = buildTournament({ ...base, descriptor: veredal(), sources: new Map([[normalizeId(src.id), src]]) });
    expect(tournament.status).toBe('empty');
    expect(tournament.sections).toEqual([]);
  });
});

describe('referencias y pasos de extensión', () => {
  it('equipo inexistente → null + warning; existente se conserva', () => {
    const { tournament, issues } = buildTournament({
      ...base,
      descriptor: veredal(),
      sources: sourcesOf(equipos),
      steps: {
        matches: (ctx) => [
          {
            id: 'm1',
            homeTeamId: ctx.teamRef(ctx.teams[0]!.id.replace(/-/g, ''), 'Partido m1'),
            awayTeamId: ctx.teamRef('no-existe', 'Partido m1'),
            kickoff: null,
            phase: null,
            venue: null,
            status: 'scheduled',
            homeGoals: null,
            awayGoals: null,
            walkover: null,
            stage: null,
          },
        ],
      },
    });
    expect(tournament.matches[0]!.homeTeamId).toBe(tournament.teams[0]!.id);
    expect(tournament.matches[0]!.awayTeamId).toBeNull();
    expect(issues.some((i) => i.severity === 'warning' && /m1/.test(i.message))).toBe(true);
    expect(tournament.sections).toContain('schedule');
  });
});

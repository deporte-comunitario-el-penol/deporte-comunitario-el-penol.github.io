import { describe, expect, it } from 'vitest';
import { describeTournament, type TournamentDescriptor } from '@/lib/notion/discover';
import type { RecordMap } from '@/lib/notion/public-site';
import { buildTournament, normalizeId, type SourceData } from '@/lib/domain/build-tournament';
import { defaultSort } from '@/lib/domain/standings';
import { asNumber, asText, findProp, ALIASES } from '@/lib/notion/mapping';
import type { OfficialRow } from '@/lib/notion/official';
import veredalPage from '../fixtures/notion/public-veredal.json';
import gremiosPage from '../fixtures/notion/public-gremios.json';
import equipos from '../fixtures/notion/official-veredal-equipos.json';
import f7 from '../fixtures/notion/official-f7-equipos.json';

const VEREDAL = 'd6496e91-bc55-4939-934c-a68300b4a89c';
const GREMIOS = '7a54cc91-4730-4b2b-8a43-026dfb41bd24';
type Fx = { dataSource: { id: string; properties: SourceData['properties'] }; rows: unknown[] };
const toSource = (f: Fx): SourceData =>
  structuredClone({ id: f.dataSource.id, properties: f.dataSource.properties, rows: f.rows as OfficialRow[] });
const sourcesOf = (...fx: Fx[]) => new Map(fx.map((f) => [normalizeId(f.dataSource.id), toSource(f)]));
const describe_ = (page: unknown, id: string, name: string) =>
  describeTournament(structuredClone(page) as unknown as RecordMap, id, name, 'Fútbol').descriptor;
const base = { slug: 't', updatedAt: '2026-12-13T12:00:00Z' };

const rowsById = (f: Fx) => new Map((f.rows as OfficialRow[]).map((r) => [r.id, r]));
const pts = (r: OfficialRow) => asNumber(findProp(r.properties, ALIASES.points))!;

describe('posiciones como espejo de las vistas (datos reales)', () => {
  const { tournament } = buildTournament({ ...base, descriptor: describe_(veredalPage, VEREDAL, 'Torneo Veredal'), sources: sourcesOf(equipos) });

  it('una tabla por vista, con nombre de grupo desde el encabezado', () => {
    expect(tournament.groups.map((g) => g.name)).toEqual(['Grupo A', 'Grupo B', 'Grupo C']);
    expect(tournament.sections[0]).toBe('standings');
  });

  it('cada tabla solo contiene equipos de su grupo (filtro de la vista)', () => {
    const team = new Map(tournament.teams.map((t) => [t.id, t]));
    for (const g of tournament.groups) {
      const letter = g.name!.replace('Grupo ', '');
      expect(g.standings.length).toBeGreaterThan(0);
      for (const r of g.standings) expect(team.get(r.teamId)!.group).toBe(letter);
    }
    expect(tournament.groups.flatMap((g) => g.standings).length).toBe(equipos.rows.length);
  });

  it('valores de Notion sin recalcular, posiciones 1..n y PTS descendente', () => {
    const src = rowsById(equipos as Fx);
    for (const g of tournament.groups) {
      expect(g.standings.map((r) => r.position)).toEqual(g.standings.map((_, i) => i + 1));
      const points = g.standings.map((r) => r.points);
      expect(points).toEqual([...points].sort((a, b) => b - a));
      for (const r of g.standings) expect(r.points).toBe(pts(src.get(r.teamId)!));
    }
  });
});

describe('base compartida', () => {
  it('Gremios: solo equipos con Torneo = Gremio, una tabla sin nombre', () => {
    const { tournament } = buildTournament({ ...base, descriptor: describe_(gremiosPage, GREMIOS, 'Torneo Gremios'), sources: sourcesOf(f7) });
    expect(tournament.groups).toHaveLength(1);
    expect(tournament.groups[0]!.name).toBeNull();
    const src = rowsById(f7 as Fx);
    for (const r of tournament.groups[0]!.standings) {
      expect(asText(findProp(src.get(r.teamId)!.properties, ['Torneo']))).toBe('Gremio');
    }
  });
});

describe('respaldos del espejo', () => {
  it('nombre de grupo desde el filtro cuando no hay encabezado', () => {
    const d = describe_(veredalPage, VEREDAL, 'Torneo Veredal');
    // Sin encabezados, discover usa el valor del filtro de Grupo
    const page = structuredClone(veredalPage) as unknown as RecordMap;
    page.block[VEREDAL]!.content = page.block[VEREDAL]!.content!.filter((id) => page.block[id]?.type !== 'sub_sub_header');
    const noHeadings = describeTournament(page, VEREDAL, 'Torneo Veredal', 'Fútbol').descriptor;
    expect(noHeadings.views.filter((v) => v.section === 'standings').map((v) => v.groupLabel)).toEqual(
      d.views.filter((v) => v.section === 'standings').map((v) => v.groupLabel),
    );
  });

  it('sin vista de posiciones: orden por defecto PTS ↓, DG ↓, GF ↓, GC ↓, JL ↑ y un grupo por Team.group', () => {
    const d = describe_(veredalPage, VEREDAL, 'Torneo Veredal');
    const withoutStandings: TournamentDescriptor = { ...d, views: d.views.filter((v) => v.section !== 'standings') };
    // Se mantiene la base de equipos como vista sin sección para poder identificarla
    const teamsView = { ...d.views.find((v) => v.section === 'standings')!, section: null, filters: [], sort: [] };
    const { tournament } = buildTournament({
      ...base,
      descriptor: { ...withoutStandings, views: [...withoutStandings.views, teamsView] },
      sources: sourcesOf(equipos),
    });
    expect(tournament.groups.map((g) => g.name)).toEqual(['Grupo A', 'Grupo B', 'Grupo C']);
    for (const g of tournament.groups) {
      for (let i = 1; i < g.standings.length; i++) {
        const [a, b] = [g.standings[i - 1]!, g.standings[i]!];
        expect(a.points > b.points || (a.points === b.points && a.goalDiff >= b.goalDiff)).toBe(true);
      }
    }
  });

  it('defaultSort usa los ids de propiedad decodificados', () => {
    const sorts = defaultSort((equipos.rows[0] as OfficialRow).properties);
    expect(sorts.map((s) => s.direction)).toEqual(['descending', 'descending', 'descending', 'descending', 'ascending']);
    expect(sorts[0]!.property).toBe('vugL');
  });
});

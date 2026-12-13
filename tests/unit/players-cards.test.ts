import { describe, expect, it } from 'vitest';
import { describeTournament } from '@/lib/notion/discover';
import type { RecordMap } from '@/lib/notion/public-site';
import { buildTournament, normalizeId, type SourceData } from '@/lib/domain/build-tournament';
import { cardType } from '@/lib/domain/cards';
import { TournamentSchema } from '@/lib/domain/schema';
import type { OfficialRow } from '@/lib/notion/official';
import { asNumber, findProp } from '@/lib/notion/mapping';
import veredalPage from '../fixtures/notion/public-veredal.json';
import equipos from '../fixtures/notion/official-veredal-equipos.json';
import programacion from '../fixtures/notion/official-veredal-programacion.json';
import jugadores from '../fixtures/notion/official-veredal-jugadores.json';
import tarjetas from '../fixtures/notion/official-veredal-tarjetas.json';

const VEREDAL = 'd6496e91-bc55-4939-934c-a68300b4a89c';
type Fx = { dataSource: { id: string; properties: SourceData['properties'] }; rows: unknown[] };
const toSource = (f: Fx): SourceData =>
  structuredClone({ id: f.dataSource.id, properties: f.dataSource.properties, rows: f.rows as OfficialRow[] });

function build(mutate?: (sources: Map<string, SourceData>) => void) {
  const descriptor = describeTournament(structuredClone(veredalPage) as unknown as RecordMap, VEREDAL, 'Torneo Veredal', 'Fútbol').descriptor;
  const sources = new Map([equipos, programacion, jugadores, tarjetas].map((f) => [normalizeId((f as Fx).dataSource.id), toSource(f as Fx)]));
  mutate?.(sources);
  return buildTournament({ descriptor, slug: 'v', updatedAt: '2026-12-13T12:00:00Z', sources });
}

describe('jugadores, goleadores y valla (datos reales Veredal)', () => {
  const { tournament } = build();
  const byId = new Map(tournament.players.map((p) => [p.id, p]));

  it('el torneo completo valida con el esquema e incluye las secciones', () => {
    expect(() => TournamentSchema.parse(tournament)).not.toThrow();
    expect(tournament.sections).toEqual(expect.arrayContaining(['scorers', 'goalkeepers', 'cards']));
  });

  it('goleadores: goles > 0, orden descendente, empates por nombre', () => {
    const list = tournament.scorers.map((id) => byId.get(id)!);
    expect(list.length).toBeGreaterThan(0);
    for (const p of list) expect(p.goals).toBeGreaterThan(0);
    for (let i = 1; i < list.length; i++) {
      const [a, b] = [list[i - 1]!, list[i]!];
      expect(a.goals > b.goals || (a.goals === b.goals && a.name.localeCompare(b.name, 'es') <= 0)).toBe(true);
    }
  });

  it('goles = valor de Notion (rollup), sin recalcular', () => {
    const raw = new Map((jugadores.rows as OfficialRow[]).map((r) => [r.id, asNumber(findProp(r.properties, ['Goles']))]));
    for (const p of tournament.players) expect(p.goals).toBe(raw.get(p.id) ?? 0);
  });

  it('valla: solo arqueros, ascendente por goles en contra', () => {
    const list = tournament.goalkeepers.map((id) => byId.get(id)!);
    expect(list.length).toBeGreaterThan(0);
    for (const p of list) expect(p.isGoalkeeper).toBe(true);
    const gc = list.map((p) => p.goalsConceded ?? Infinity);
    expect(gc).toEqual([...gc].sort((a, b) => a - b));
  });

  it('jugadores solo de equipos del torneo', () => {
    const teams = new Set(tournament.teams.map((t) => t.id));
    for (const p of tournament.players) expect(p.teamId === null || teams.has(p.teamId)).toBe(true);
  });
});

describe('tarjetas', () => {
  it('tipo desde el select con alias de texto', () => {
    expect(cardType('Amarilla')).toBe('yellow');
    expect(cardType('Tarjeta azul')).toBe('blue');
    expect(cardType('ROJA')).toBe('red');
    expect(cardType('Verde')).toBeNull();
  });

  it('datos reales: todas las tarjetas, con Pagada y Nota y ninguna otra propiedad', () => {
    const { tournament } = build();
    expect(tournament.cards.length).toBe(tarjetas.rows.length);
    const raw = new Map((tarjetas.rows as OfficialRow[]).map((r) => [r.id, r.properties]));
    for (const c of tournament.cards) {
      expect(Object.keys(c).sort()).toEqual(['id', 'matchId', 'note', 'paid', 'playerId', 'teamId', 'type']);
      expect(c.paid).toBe(raw.get(c.id)!['Pagada']!.checkbox);
    }
  });

  it('Nota con texto se publica; sin columna Pagada → paid null', () => {
    const { tournament } = build((sources) => {
      const rows = sources.get(normalizeId(tarjetas.dataSource.id))!.rows;
      rows[0]!.properties['Nota'] = { id: 'n', type: 'rich_text', rich_text: [{ plain_text: '2 fechas de sanción' }] };
      delete rows[1]!.properties['Pagada'];
    });
    const byId = new Map(tournament.cards.map((c) => [c.id, c]));
    const rows = tarjetas.rows as OfficialRow[];
    expect(byId.get(rows[0]!.id)!.note).toBe('2 fechas de sanción');
    expect(byId.get(rows[1]!.id)!.paid).toBeNull();
  });

  it('ordenadas por fecha del partido, más reciente primero; sin partido al final', () => {
    const { tournament } = build((sources) => {
      const cards = sources.get(normalizeId(tarjetas.dataSource.id))!;
      const matches = sources.get(normalizeId(programacion.dataSource.id))!.rows;
      const [older, newer] = [...matches].sort((a, b) =>
        String((a.properties['Date']!.date as { start: string }).start).localeCompare(String((b.properties['Date']!.date as { start: string }).start)),
      ).filter((_, i, arr) => i === 0 || i === arr.length - 1);
      const setMatch = (r: OfficialRow, id: string | null) =>
        (r.properties['Partido'] = { id: 'p', type: 'relation', relation: id ? [{ id }] : [] });
      setMatch(cards.rows[0]!, older!.id);
      setMatch(cards.rows[1]!, newer!.id);
      for (const r of cards.rows.slice(2)) setMatch(r, null);
    });
    const ids = tournament.cards.map((c) => c.id);
    const rows = tarjetas.rows as OfficialRow[];
    expect(ids[0]).toBe(rows[1]!.id);
    expect(ids[1]).toBe(rows[0]!.id);
    for (const c of tournament.cards.slice(2)) expect(c.matchId).toBeNull();
  });
});

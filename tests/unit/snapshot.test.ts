import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getSnapshot, getTournament, getTeam, getTournaments, teamsById } from '@/lib/snapshot';

let prev: string | undefined;
beforeAll(() => {
  prev = process.env.SNAPSHOT;
  process.env.SNAPSHOT = 'fixture';
});
afterAll(() => {
  if (prev === undefined) delete process.env.SNAPSHOT;
  else process.env.SNAPSHOT = prev;
});

describe('cargador del snapshot (fixture)', () => {
  it('el fixture es válido y cubre los casos requeridos', () => {
    const snap = getSnapshot();
    const ts = getTournaments();
    expect(ts.some((t) => t.groups.length > 1)).toBe(true); // con grupos
    expect(ts.some((t) => t.groups.length === 1 && t.groups[0]!.name === null)).toBe(true); // sin grupos
    expect(ts.some((t) => t.status === 'stale')).toBe(true);
    expect(ts.some((t) => t.info !== null)).toBe(true);
    const matches = ts.flatMap((t) => t.matches);
    expect(matches.some((m) => m.walkover !== null)).toBe(true);
    expect(matches.some((m) => m.kickoff !== null && m.kickoff.time === null)).toBe(true);
    expect(snap.home.sections.map((s) => s.kind)).toEqual(['news', 'sponsors', 'generic']);
    const newsTypes = snap.home.sections[0]!.blocks.map((b) => b.type);
    expect(newsTypes).toEqual(expect.arrayContaining(['paragraph', 'image', 'link']));
    expect(snap.home.sections[1]!.blocks[0]!.type).toBe('columns');
  });

  it('helpers por slug', () => {
    const t = getTournament('torneo-veredal')!;
    expect(t.name).toBe('Torneo Veredal');
    expect(getTeam(t, 'la-meseta')?.name).toBe('La Meseta');
    expect(getTournament('no-existe')).toBeUndefined();
    expect(teamsById(t).get('v-a1')?.slug).toBe('la-meseta');
  });

  it('las referencias del fixture existen', () => {
    for (const t of getTournaments()) {
      const ids = teamsById(t);
      for (const g of t.groups) for (const r of g.standings) expect(ids.has(r.teamId)).toBe(true);
      for (const m of t.matches) {
        if (m.homeTeamId) expect(ids.has(m.homeTeamId)).toBe(true);
        if (m.awayTeamId) expect(ids.has(m.awayTeamId)).toBe(true);
      }
      const players = new Set(t.players.map((p) => p.id));
      for (const id of [...t.scorers, ...t.goalkeepers]) expect(players.has(id)).toBe(true);
    }
  });
});

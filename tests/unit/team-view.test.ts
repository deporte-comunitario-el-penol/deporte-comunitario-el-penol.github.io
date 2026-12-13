import { describe, expect, it } from 'vitest';
import { teamView } from '@/lib/domain/team-view';
import { SnapshotSchema, type Tournament } from '@/lib/domain/schema';
import raw from '../fixtures/snapshot.sample.json';

const snapshot = SnapshotSchema.parse(raw);
const veredal = snapshot.tournaments.find((t) => t.slug === 'torneo-veredal')!;

describe('ficha de equipo', () => {
  const v = teamView(veredal, 'la-meseta')!;

  it('posición y grupo desde la tabla de posiciones', () => {
    expect(v.team.name).toBe('La Meseta');
    expect(v.standing?.group.name).toBe('Grupo A');
    expect(v.standing?.row.position).toBe(1);
  });

  it('solo sus partidos, separados en resultados y próximos', () => {
    expect(v.matches.map((m) => m.id).sort()).toEqual(['v-m1', 'v-m3', 'v-m7']);
    const ids = (days: typeof v.schedule.results) => days.flatMap((d) => d.phases.flatMap((p) => p.matches.map((m) => m.id)));
    expect(ids(v.schedule.results).sort()).toEqual(['v-m1', 'v-m3']);
    expect([...ids(v.schedule.upcoming), ...(v.schedule.undated ? ids([v.schedule.undated]) : [])]).toEqual(['v-m7']);
  });

  it('jugadores con goles del equipo, en el orden de goleadores; sin goles fuera', () => {
    expect(v.scorers.map((p) => p.name)).toEqual(['Juan Pérez']);
  });

  it('tarjetas del equipo', () => {
    expect(v.cards.map((c) => c.id).sort()).toEqual(['c1', 'c3']);
  });

  it('equipo sin partidos ni tabla; slug inexistente → null', () => {
    const t: Tournament = { ...veredal, groups: [], matches: [] };
    const lone = teamView(t, 'la-hondita')!;
    expect(lone.standing).toBeNull();
    expect(lone.matches).toEqual([]);
    expect(lone.schedule).toEqual({ upcoming: [], results: [], undated: null });
    expect(teamView(veredal, 'no-existe')).toBeNull();
  });
});

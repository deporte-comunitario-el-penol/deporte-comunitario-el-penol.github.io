import { describe, expect, it } from 'vitest';
import { groupSchedule } from '@/lib/domain/schedule';
import type { Match } from '@/lib/domain/schema';

const m = (id: string, date: string | null, time: string | null, played: boolean, phase: string | null = 'Fase 1'): Match => ({
  id,
  homeTeamId: 'a',
  awayTeamId: 'b',
  kickoff: date ? { date, time } : null,
  venue: null,
  phase,
  status: played ? 'played' : 'scheduled',
  homeGoals: played ? 1 : null,
  awayGoals: played ? 0 : null,
  walkover: null,
  stage: null,
});

describe('groupSchedule', () => {
  const s = groupSchedule([
    m('r1', '2026-12-06', '15:00', true),
    m('u2', '2026-12-20', '16:00', false, 'Final'),
    m('r2', '2026-12-07', '17:00', true),
    m('r3', '2026-12-07', '15:00', true, 'Fase 2'),
    m('u1', '2026-12-19', '20:00', false, 'Semifinal'),
    m('u0', '2026-12-19', null, false, 'Semifinal'),
    m('x1', null, null, false, 'Final'),
    m('x0', null, null, true),
  ]);

  it('próximos: el más cercano primero, sin hora al final del día', () => {
    expect(s.upcoming.map((d) => d.date)).toEqual(['2026-12-19', '2026-12-20']);
    expect(s.upcoming[0]!.phases[0]!.matches.map((x) => x.id)).toEqual(['u1', 'u0']);
  });

  it('resultados: el día más reciente primero, por hora dentro del día, separado por fase', () => {
    expect(s.results.map((d) => d.date)).toEqual(['2026-12-07', '2026-12-06']);
    expect(s.results[0]!.phases.map((p) => [p.phase, p.matches.map((x) => x.id)])).toEqual([
      ['Fase 2', ['r3']],
      ['Fase 1', ['r2']],
    ]);
  });

  it('sin fecha al final, pendientes antes que jugados', () => {
    expect(s.undated?.date).toBeNull();
    expect(s.undated!.phases.flatMap((p) => p.matches.map((x) => x.id))).toEqual(['x1', 'x0']);
  });

  it('sin partidos → todo vacío', () => {
    expect(groupSchedule([])).toEqual({ upcoming: [], results: [], undated: null });
  });
});

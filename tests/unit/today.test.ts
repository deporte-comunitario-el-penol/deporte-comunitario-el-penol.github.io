import { describe, expect, it } from 'vitest';
import { selectHome, type Entry } from '@/scripts/today';
import { todayInBogota } from '@/lib/format';

const e = (id: string, date: string, time: string | null = null, pending = true): Entry => ({ id, date, time, pending });

describe('selectHome', () => {
  it('partidos de hoy ordenados por hora; sin hora al final', () => {
    const win = [e('b', '2026-12-13', '16:00'), e('x', '2026-12-12', '10:00'), e('c', '2026-12-13', null), e('a', '2026-12-13', '14:00')];
    expect(selectHome(win, [], '2026-12-13')).toEqual({ mode: 'today', ids: ['a', 'b', 'c'] });
  });

  it('"hoy" en Bogotá cerca de medianoche UTC', () => {
    // 2026-12-14 03:00 UTC = 2026-12-13 22:00 en Bogotá
    const today = todayInBogota(new Date('2026-12-14T03:00:00Z'));
    expect(selectHome([e('a', '2026-12-13', '20:00')], [], today).mode).toBe('today');
  });

  it('sin partidos hoy → los 10 próximos pendientes, aunque estén a más de 14 días', () => {
    const upcoming = [
      ...Array.from({ length: 12 }, (_, i) => e(`p${i}`, `2027-01-${String(10 + i).padStart(2, '0')}`, '15:00')),
      e('jugado', '2026-12-20', '15:00', false),
      e('pasado', '2026-12-01', '15:00'),
    ];
    const r = selectHome([e('ayer', '2026-12-12')], upcoming, '2026-12-13');
    expect(r.mode).toBe('upcoming');
    expect(r.ids).toEqual(Array.from({ length: 10 }, (_, i) => `p${i}`));
  });

  it('sin partidos en absoluto → próximos vacío', () => {
    expect(selectHome([], [], '2026-12-13')).toEqual({ mode: 'upcoming', ids: [] });
  });
});

import { describe, expect, it } from 'vitest';
import { formatKickoff, formatDateLong, formatTime, todayInBogota, formatUpdatedAt } from '@/lib/format';

describe('formato es-CO / America/Bogota', () => {
  it('formatea hora en 12 h con a. m./p. m.', () => {
    expect(formatTime('21:00')).toBe('9:00 p. m.');
    expect(formatTime('09:05')).toBe('9:05 a. m.');
    expect(formatTime('12:30')).toBe('12:30 p. m.');
    expect(formatTime('00:15')).toBe('12:15 a. m.');
  });

  it('formatea fecha y hora del partido', () => {
    expect(formatKickoff({ date: '2026-12-06', time: '21:00' })).toBe('dom 6 dic · 9:00 p. m.');
    expect(formatKickoff({ date: '2026-12-05', time: null })).toBe('sáb 5 dic · Hora por confirmar');
    expect(formatKickoff(null)).toBe('Fecha por confirmar');
  });

  it('formatea fechas largas para encabezados', () => {
    expect(formatDateLong('2026-12-06')).toBe('Domingo 6 de diciembre');
  });

  it('calcula "hoy" en Bogotá aunque en UTC ya sea mañana', () => {
    // 2026-12-07 03:30 UTC = 2026-12-06 22:30 en Bogotá (UTC-5)
    expect(todayInBogota(new Date('2026-12-07T03:30:00Z'))).toBe('2026-12-06');
    expect(todayInBogota(new Date('2026-12-07T05:00:00Z'))).toBe('2026-12-07');
  });

  it('formatea la marca de actualización', () => {
    expect(formatUpdatedAt('2026-12-10T19:30:00Z')).toBe('10 dic 2026, 2:30 p. m.');
  });
});

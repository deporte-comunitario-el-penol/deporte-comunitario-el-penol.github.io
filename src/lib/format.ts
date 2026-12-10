/**
 * Formato de fechas y horas en español de Colombia, zona America/Bogota (FR-018).
 * Implementado sin depender de los datos de locale de Intl para que el resultado sea idéntico
 * en Node (build) y en cualquier navegador.
 */
export const TIME_ZONE = 'America/Bogota';

const DAYS_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const DAYS_LONG = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const MONTHS_LONG = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export interface Kickoff {
  date: string; // YYYY-MM-DD
  time: string | null; // HH:mm
}

function parseDate(date: string) {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  // Día de la semana de una fecha civil (sin zona horaria).
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, weekday };
}

export function formatTime(time: string): string {
  const [hh, mm] = time.split(':').map(Number) as [number, number];
  const suffix = hh < 12 ? 'a. m.' : 'p. m.';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${String(mm).padStart(2, '0')} ${suffix}`;
}

export function formatDateShort(date: string): string {
  const { m, d, weekday } = parseDate(date);
  return `${DAYS_SHORT[weekday]} ${d} ${MONTHS_SHORT[m - 1]}`;
}

export function formatDateLong(date: string): string {
  const { m, d, weekday } = parseDate(date);
  return `${DAYS_LONG[weekday]} ${d} de ${MONTHS_LONG[m - 1]}`;
}

export function formatKickoff(kickoff: Kickoff | null): string {
  if (!kickoff) return 'Fecha por confirmar';
  const time = kickoff.time ? formatTime(kickoff.time) : 'Hora por confirmar';
  return `${formatDateShort(kickoff.date)} · ${time}`;
}

/** Partes de fecha/hora de un instante en Bogotá. */
export function bogotaParts(instant: Date): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

/** Fecha (YYYY-MM-DD) actual en Bogotá. */
export function todayInBogota(now: Date = new Date()): string {
  return bogotaParts(now).date;
}

/** "10 dic 2026, 2:30 p. m." en hora de Bogotá. */
export function formatUpdatedAt(iso: string): string {
  const { date, time } = bogotaParts(new Date(iso));
  const { y, m, d } = parseDate(date);
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}, ${formatTime(time)}`;
}

/** Suma días a una fecha civil YYYY-MM-DD. */
export function addDays(date: string, days: number): string {
  const { y, m, d } = parseDate(date);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

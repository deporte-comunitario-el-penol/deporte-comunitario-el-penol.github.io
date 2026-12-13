/**
 * "Programación de hoy" (research D6; FR-007, FR-008). Función pura compartida por el build
 * (estado inicial sin JS) y por la isla del cliente, que recalcula "hoy" en America/Bogota.
 */
export interface Entry {
  id: string;
  date: string; // YYYY-MM-DD (Bogotá)
  time: string | null; // HH:mm
  pending: boolean;
}

export const UPCOMING_LIMIT = 10;

const byKickoff = (a: Entry, b: Entry) =>
  `${a.date}T${a.time ?? '99:99'}`.localeCompare(`${b.date}T${b.time ?? '99:99'}`);

/**
 * - Hay partidos hoy → modo `today` con esos partidos por hora.
 * - Si no → modo `upcoming` con los 10 próximos pendientes (sin límite de fecha).
 */
export function selectHome(
  windowEntries: Entry[],
  upcomingEntries: Entry[],
  today: string,
): { mode: 'today' | 'upcoming'; ids: string[] } {
  const todays = windowEntries.filter((e) => e.date === today).sort(byKickoff);
  if (todays.length > 0) return { mode: 'today', ids: todays.map((e) => e.id) };
  const next = upcomingEntries
    .filter((e) => e.pending && e.date >= today)
    .sort(byKickoff)
    .slice(0, UPCOMING_LIMIT);
  return { mode: 'upcoming', ids: next.map((e) => e.id) };
}

/** Lee las entradas de las tarjetas renderizadas (atributos data-*). */
function entriesIn(root: ParentNode): Entry[] {
  return [...root.querySelectorAll<HTMLElement>('[data-match]')].map((el) => ({
    id: el.dataset.match!,
    date: el.dataset.date!,
    time: el.dataset.time || null,
    pending: el.dataset.pending === 'true',
  }));
}

/** Isla del cliente: muestra/oculta las tarjetas ya renderizadas, sin framework. */
export function hydrateToday(today: string, doc: Document = document): void {
  const todayRoot = doc.querySelector<HTMLElement>('[data-today]');
  const upcomingRoot = doc.querySelector<HTMLElement>('[data-upcoming]');
  if (!todayRoot || !upcomingRoot) return;
  const { mode, ids } = selectHome(entriesIn(todayRoot), entriesIn(upcomingRoot), today);
  const show = new Set(ids);

  todayRoot.hidden = mode !== 'today';
  upcomingRoot.hidden = mode !== 'upcoming';
  const active = mode === 'today' ? todayRoot : upcomingRoot;
  for (const el of active.querySelectorAll<HTMLElement>('[data-match]')) el.hidden = !show.has(el.dataset.match!);
  // Oculta los grupos (disciplina/torneo) que quedaron sin partidos visibles.
  for (const group of [...active.querySelectorAll<HTMLElement>('[data-group]')].reverse()) {
    group.hidden = !group.querySelector('[data-match]:not([hidden])');
  }
  const empty = upcomingRoot.querySelector<HTMLElement>('[data-empty]');
  if (empty) empty.hidden = mode !== 'upcoming' || ids.length > 0;
  // En modo próximos, se respeta el orden cronológico.
  if (mode === 'upcoming') {
    const list = upcomingRoot.querySelector('[data-list]');
    for (const id of ids) {
      const el = list?.querySelector(`[data-match="${CSS.escape(id)}"]`);
      if (el) list!.appendChild(el.closest('li') ?? el);
    }
  }
}

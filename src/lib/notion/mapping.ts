/**
 * Mapeo de propiedades de la API oficial a valores de dominio.
 * Ver contracts/notion-mapping.md. NUNCA se leen `Pagada` ni `Nota` (FR-023).
 */
import type { OfficialProperty } from './official';
import { bogotaParts, type Kickoff } from '../format';

export type Props = Record<string, OfficialProperty>;

/** Minúsculas, sin tildes, sin emojis/símbolos, espacios colapsados. */
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Alias aceptados por campo de dominio (respaldo cuando la vista no define la propiedad). */
export const ALIASES = {
  teamName: ['Equipo'],
  teamGroup: ['Grupo'],
  played: ['PJ'],
  won: ['PG'],
  drawn: ['PE'],
  lost: ['PP'],
  goalsFor: ['GF'],
  goalsAgainst: ['GC'],
  goalDiff: ['GD', 'DG'],
  points: ['PTS', 'Puntos'],
  fairPlay: ['JL'],
  yellowCount: ['Número de amarillas'],
  blueCount: ['Número de azules'],
  redCount: ['Número de rojas'],
  homeTeam: ['Equipo 1'],
  awayTeam: ['Equipo 2'],
  homeGoals: ['Equipo 1 Goles'],
  awayGoals: ['Equipo 2 Goles'],
  played_flag: ['Jugado'],
  homeWalkover: ['Por W Equipo 1'],
  awayWalkover: ['Por W Equipo 2'],
  kickoff: ['Date', 'Fecha'],
  phase: ['Fase del torneo', 'Fase'],
  venue: ['Cancha', 'Escenario', 'Lugar', 'Sede'],
  playerName: ['Nombre'],
  playerTeam: ['Equipo'],
  goals: ['Goles'],
  isGoalkeeper: ['Es arquero', 'Es arquera', 'Es portero', 'Es portera'],
  goalsConceded: ['Goles en contra total', 'Goles en contra'],
  cardType: ['Tarjeta'],
  cardPlayer: ['Nombre'],
  cardTeam: ['Equipo', 'Equipo para el JL'],
  cardMatch: ['Partido'],
  cardNote: ['Nota', 'Notas', 'Observación', 'Observaciones', 'Sanción'],
} as const satisfies Record<string, readonly string[]>;

export function findProp(props: Props, aliases: readonly string[]): OfficialProperty | undefined {
  const wanted = aliases.map(normalizeName);
  for (const w of wanted) {
    for (const [name, p] of Object.entries(props)) {
      if (normalizeName(name) === w) return p;
    }
  }
  return undefined;
}

/** Busca por id de propiedad del sitio publicado (el id oficial viene codificado en URL). */
export function propById(props: Props, v3Id: string): OfficialProperty | undefined {
  for (const p of Object.values(props)) {
    let id = p.id;
    try {
      id = decodeURIComponent(p.id);
    } catch {
      /* id sin codificar */
    }
    if (id === v3Id) return p;
  }
  return undefined;
}

type Rich = Array<{ plain_text?: string }>;
const richToText = (r: unknown): string =>
  Array.isArray(r) ? (r as Rich).map((x) => x.plain_text ?? '').join('') : '';

export function asText(p: OfficialProperty | undefined): string {
  if (!p) return '';
  switch (p.type) {
    case 'title':
      return richToText(p.title).trim();
    case 'rich_text':
      return richToText(p.rich_text).trim();
    case 'select':
      return ((p.select as { name?: string } | null)?.name ?? '').trim();
    case 'formula': {
      const f = p.formula as { type: string; string?: string | null; number?: number | null };
      if (f.type === 'string') return (f.string ?? '').trim();
      if (f.type === 'number' && f.number != null) return String(f.number);
      return '';
    }
    default:
      return asStrings(p).join(', ');
  }
}

export function asNumber(p: OfficialProperty | undefined): number | null {
  if (!p) return null;
  if (p.type === 'number') return typeof p.number === 'number' ? p.number : null;
  if (p.type === 'formula') {
    const f = p.formula as { type: string; number?: number | null };
    return f.type === 'number' && typeof f.number === 'number' ? f.number : null;
  }
  if (p.type === 'rollup') {
    const r = p.rollup as { type: string; number?: number | null; array?: OfficialProperty[] };
    if (r.type === 'number') return typeof r.number === 'number' ? r.number : null;
    if (r.type === 'array' && r.array?.length === 1) return asNumber(r.array[0] as OfficialProperty);
  }
  return null;
}

export function asBoolean(p: OfficialProperty | undefined): boolean {
  if (!p) return false;
  if (p.type === 'checkbox') return p.checkbox === true;
  if (p.type === 'formula') {
    const f = p.formula as { type: string; boolean?: boolean | null };
    return f.type === 'boolean' && f.boolean === true;
  }
  return false;
}

/** Valores de texto de select, multi_select, status, title/rich_text o rollup de esos tipos. */
export function asStrings(p: OfficialProperty | undefined): string[] {
  if (!p) return [];
  switch (p.type) {
    case 'select':
    case 'status': {
      const v = p[p.type] as { name?: string } | null;
      return v?.name ? [v.name] : [];
    }
    case 'multi_select':
      return ((p.multi_select as Array<{ name: string }>) ?? []).map((x) => x.name);
    case 'title':
    case 'rich_text': {
      const t = richToText(p[p.type]).trim();
      return t ? [t] : [];
    }
    case 'formula': {
      const t = asText(p);
      return t ? [t] : [];
    }
    case 'rollup': {
      const r = p.rollup as { type: string; array?: OfficialProperty[] };
      if (r.type !== 'array') return [];
      return (r.array ?? []).flatMap((x) => asStrings({ ...x, id: p.id } as OfficialProperty));
    }
    default:
      return [];
  }
}

export function asRelationIds(p: OfficialProperty | undefined): string[] {
  if (!p) return [];
  if (p.type === 'relation') return ((p.relation as Array<{ id: string }>) ?? []).map((r) => r.id);
  if (p.type === 'rollup') {
    const r = p.rollup as { type: string; array?: OfficialProperty[] };
    if (r.type === 'array') return (r.array ?? []).flatMap((x) => asRelationIds({ ...x, id: p.id } as OfficialProperty));
  }
  return [];
}

/** Fecha de Notion → fecha/hora civil en Bogotá. */
export function asKickoff(p: OfficialProperty | undefined): Kickoff | null {
  if (!p) return null;
  let start: string | undefined;
  if (p.type === 'date') start = (p.date as { start?: string } | null)?.start;
  else if (p.type === 'formula') {
    const f = p.formula as { type: string; date?: { start?: string } | null };
    if (f.type === 'date') start = f.date?.start;
  } else if (p.type === 'rollup') {
    const r = p.rollup as { type: string; date?: { start?: string } | null };
    if (r.type === 'date') start = r.date?.start;
  }
  if (!start) return null;
  if (!start.includes('T')) return { date: start.slice(0, 10), time: null };
  return bogotaParts(new Date(start));
}

/** Valor comparable para ordenar: número o texto normalizado; null al final. */
export function asComparable(p: OfficialProperty | undefined): number | string | null {
  if (!p) return null;
  const n = asNumber(p);
  if (n !== null) return n;
  if (p.type === 'checkbox' || (p.type === 'formula' && (p.formula as { type: string }).type === 'boolean')) {
    return asBoolean(p) ? 1 : 0;
  }
  const k = asKickoff(p);
  if (k) return `${k.date}T${k.time ?? '00:00'}`;
  const s = asText(p);
  return s ? normalizeName(s) : null;
}

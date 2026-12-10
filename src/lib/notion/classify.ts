/** Clasificación de bases por propiedades y de vistas por título (contracts/notion-mapping.md). */
import { ALIASES, normalizeName } from './mapping';

export type SourceKind = 'teams' | 'matches' | 'players' | 'cards' | 'goal-events' | 'unknown';
export type ViewSection = 'standings' | 'schedule' | 'scorers' | 'goalkeepers' | 'cards';

export function classifyByNames(propertyNames: string[]): SourceKind {
  const set = new Set(propertyNames.map(normalizeName));
  const has = (n: string) => set.has(normalizeName(n));
  if (has('PTS') && has('PJ')) return 'teams';
  if (has('Equipo 1 Goles') && has('Equipo 2 Goles')) return 'matches';
  if (ALIASES.isGoalkeeper.some(has)) return 'players';
  if (has('Tarjeta')) return 'cards';
  if (has('Goles') && has('Nombre') && has('Partido')) return 'goal-events';
  return 'unknown';
}

export function sectionFromViewTitle(title: string): ViewSection | null {
  const t = normalizeName(title);
  if (!t) return null;
  if (t.includes('posiciones')) return 'standings';
  if (t.includes('programacion') || t.includes('resultados')) return 'schedule';
  if (t.includes('goleador')) return 'scorers';
  if (t.includes('valla')) return 'goalkeepers';
  if (t.includes('tarjeta')) return 'cards';
  return null;
}

/** Sección por defecto según el tipo de base, cuando el título de la vista no lo dice. */
export function sectionFromKind(kind: SourceKind): ViewSection | null {
  switch (kind) {
    case 'teams':
      return 'standings';
    case 'matches':
      return 'schedule';
    case 'cards':
      return 'cards';
    default:
      return null;
  }
}

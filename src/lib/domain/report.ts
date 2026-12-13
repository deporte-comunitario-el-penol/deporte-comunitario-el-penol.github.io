/**
 * Reporte de datos de cada build (research D10; FR-005, FR-024, FR-026): avisos y errores por
 * torneo, torneos agregados o quitados frente al snapshot anterior, y el texto del issue de
 * GitHub "⚠️ Problemas de datos en Notion" que el workflow crea, actualiza o cierra.
 */
import type { Issue, Snapshot } from './schema';

export const ISSUE_TITLE = '⚠️ Problemas de datos en Notion';

export interface TournamentChanges {
  added: string[];
  removed: string[];
}

export interface DataReport {
  generatedAt: string;
  previousSnapshot: boolean;
  tournaments: {
    name: string;
    status: string;
    teams: number;
    matches: number;
    sections: string[];
  }[];
  /** null si no había snapshot anterior válido con qué comparar */
  changes: TournamentChanges | null;
  issues: Issue[];
}

const norm = (id: string) => id.replace(/-/g, '').toLowerCase();

/** Torneos que aparecieron o desaparecieron de la portada desde el último despliegue. */
export function tournamentChanges(
  previous: Snapshot | null,
  current: Snapshot,
): TournamentChanges | null {
  if (!previous) return null;
  const before = new Map(previous.tournaments.map((t) => [norm(t.id), t.name]));
  const after = new Map(current.tournaments.map((t) => [norm(t.id), t.name]));
  return {
    added: [...after].filter(([id]) => !before.has(id)).map(([, name]) => name),
    removed: [...before].filter(([id]) => !after.has(id)).map(([, name]) => name),
  };
}

/**
 * Cuerpo del issue en Markdown, o null si no hay nada que corregir (el workflow cierra el issue).
 * Las altas y bajas no abren el issue por sí solas: son cambios normales hechos en Notion.
 */
export function renderIssue(report: DataReport, runUrl?: string): string | null {
  if (report.issues.length === 0) return null;
  const errors = report.issues.filter((i) => i.severity === 'error').length;
  const warnings = report.issues.length - errors;
  const lines: string[] = [
    'El sitio se publicó, pero la lectura de Notion encontró problemas. Los torneos con **errores** muestran sus últimos datos válidos hasta que se corrijan en Notion.',
    '',
    `**${errors} error${errors === 1 ? '' : 'es'} · ${warnings} aviso${warnings === 1 ? '' : 's'}** — ${report.generatedAt}`,
    '',
  ];
  const groups = new Map<string, Issue[]>();
  for (const i of report.issues) {
    const key = i.tournament ?? 'General';
    groups.set(key, [...(groups.get(key) ?? []), i]);
  }
  for (const [name, list] of groups) {
    lines.push(`### ${name}`, '');
    for (const i of list)
      lines.push(`- ${i.severity === 'error' ? '❌ **Error**' : '⚠️ Aviso'}: ${i.message}`);
    lines.push('');
  }
  if (report.changes && (report.changes.added.length || report.changes.removed.length)) {
    lines.push('### Cambios en los torneos publicados', '');
    for (const n of report.changes.added) lines.push(`- ➕ Agregado: ${n}`);
    for (const n of report.changes.removed) lines.push(`- ➖ Quitado: ${n}`);
    lines.push('');
  }
  lines.push(
    '_Este issue se actualiza en cada publicación y se cierra solo cuando ya no haya problemas._',
  );
  if (runUrl) lines.push('', `Ejecución: ${runUrl}`);
  return lines.join('\n') + '\n';
}

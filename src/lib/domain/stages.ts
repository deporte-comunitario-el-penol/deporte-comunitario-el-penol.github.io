/** Etapas del torneo ("Segunda Ronda", "Torneo A"), derivadas de los grupos (research D4). */
import type { Group, Tournament } from './schema';

/** Etapas distintas, en el orden de la página de Notion. */
export function stagesOf(t: Pick<Tournament, 'groups'>): string[] {
  return [...new Set(t.groups.map((g) => g.stage).filter((s): s is string => s !== null))];
}

/** Grupos consecutivos de la misma etapa. */
export function groupByStage(groups: Group[]): Array<{ stage: string | null; groups: Group[] }> {
  const out: Array<{ stage: string | null; groups: Group[] }> = [];
  for (const g of groups) {
    const last = out.at(-1);
    if (last && last.stage === g.stage) last.groups.push(g);
    else out.push({ stage: g.stage, groups: [g] });
  }
  return out;
}

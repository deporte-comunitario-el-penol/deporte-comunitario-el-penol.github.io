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

/**
 * Reparte elementos por etapa en el orden de `stages`. Si el torneo no se divide (menos de dos
 * etapas) devuelve un único bloque sin título. Los elementos sin etapa van al final.
 */
export function splitByStage<T extends { stage: string | null }>(
  items: T[],
  stages: string[],
): Array<{ stage: string | null; items: T[] }> {
  if (stages.length < 2) return [{ stage: null, items }];
  const blocks: Array<{ stage: string | null; items: T[] }> = stages.map((stage) => ({
    stage,
    items: items.filter((x) => x.stage === stage),
  }));
  const rest = items.filter((x) => x.stage === null || !stages.includes(x.stage));
  if (rest.length > 0) blocks.push({ stage: null, items: rest });
  return blocks;
}

/** Etapa de cada equipo según la tabla de posiciones en la que aparece. */
export function teamStages(t: Pick<Tournament, 'groups'>): Map<string, string> {
  const out = new Map<string, string>();
  for (const g of t.groups) if (g.stage) for (const r of g.standings) if (!out.has(r.teamId)) out.set(r.teamId, g.stage);
  return out;
}

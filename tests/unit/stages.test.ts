import { describe, expect, it } from 'vitest';
import { groupByStage, stagesOf } from '@/lib/domain/stages';
import type { Group } from '@/lib/domain/schema';

const g = (stage: string | null, name: string | null): Group => ({ stage, name, standings: [] });

describe('etapas', () => {
  it('una etapa con varios grupos', () => {
    const groups = [g('Segunda Ronda', 'Grupo A'), g('Segunda Ronda', 'Grupo B')];
    expect(stagesOf({ groups })).toEqual(['Segunda Ronda']);
    expect(groupByStage(groups)).toEqual([{ stage: 'Segunda Ronda', groups }]);
  });

  it('dos divisiones en la misma página, en orden', () => {
    const groups = [g('Torneo A', 'Grupo A'), g('Torneo B', 'Grupo B')];
    expect(stagesOf({ groups })).toEqual(['Torneo A', 'Torneo B']);
    expect(groupByStage(groups).map((s) => [s.stage, s.groups.length])).toEqual([
      ['Torneo A', 1],
      ['Torneo B', 1],
    ]);
  });

  it('sin etapas', () => {
    expect(stagesOf({ groups: [g(null, null)] })).toEqual([]);
  });
});

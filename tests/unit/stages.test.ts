import { describe, expect, it } from 'vitest';
import { groupByStage, splitByStage, stagesOf } from '@/lib/domain/stages';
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

describe('splitByStage', () => {
  const x = (id: string, stage: string | null) => ({ id, stage });
  it('sin división: un solo bloque sin título', () => {
    expect(splitByStage([x('1', null)], ['Segunda Ronda'])).toEqual([{ stage: null, items: [x('1', null)] }]);
  });
  it('dos etapas en orden; los que no tienen etapa al final', () => {
    const r = splitByStage([x('1', 'Torneo B'), x('2', 'Torneo A'), x('3', null)], ['Torneo A', 'Torneo B']);
    expect(r.map((b) => [b.stage, b.items.map((i) => i.id)])).toEqual([
      ['Torneo A', ['2']],
      ['Torneo B', ['1']],
      [null, ['3']],
    ]);
  });
});

import { describe, expect, it } from 'vitest';
import { parseViewFilters, matchesFilters, sortRows, type ViewSort } from '@/lib/notion/filters';
import type { OfficialRow } from '@/lib/notion/official';
import { asText, findProp, ALIASES } from '@/lib/notion/mapping';
import f7 from '../fixtures/notion/official-f7-equipos.json';
import veredal from '../fixtures/notion/official-veredal-equipos.json';

const row = (properties: OfficialRow['properties']): OfficialRow => ({ id: 'r', properties });
const sel = (id: string, name: string | null) => ({ id, type: 'select', select: name ? { name } : null });
const multi = (id: string, names: string[]) => ({ id, type: 'multi_select', multi_select: names.map((name) => ({ name })) });
const check = (id: string, v: boolean) => ({ id, type: 'checkbox', checkbox: v });
const rel = (id: string, ids: string[]) => ({ id, type: 'relation', relation: ids.map((x) => ({ id: x })) });

describe('parseViewFilters', () => {
  it('lee property_filters e ignora filtros vacíos', () => {
    const view = {
      id: 'v',
      format: {
        property_filters: [
          { id: '1', filter: { property: 'G', filter: { operator: 'enum_contains', value: { type: 'exact', value: 'A' } } } },
          { id: '2', filter: { property: 'T', filter: { operator: 'enum_is', value: { type: 'exact' } } } },
        ],
      },
    };
    const { filters, warnings } = parseViewFilters(view);
    expect(filters).toEqual([{ property: 'G', operator: 'enum_contains', value: 'A' }]);
    expect(warnings).toEqual([]);
  });

  it('lee query2.filter con "and" anidado', () => {
    const view = {
      id: 'v',
      query2: {
        filter: {
          operator: 'and',
          filters: [{ property: 'C', filter: { operator: 'checkbox_is', value: { type: 'exact', value: true } } }],
        },
      },
    };
    expect(parseViewFilters(view).filters).toEqual([{ property: 'C', operator: 'checkbox_is', value: true }]);
  });

  it('marca operadores desconocidos como warning y los ignora', () => {
    const view = {
      id: 'v',
      format: {
        property_filters: [
          { id: '1', filter: { property: 'X', filter: { operator: 'date_is_within', value: { type: 'relative', value: 'x' } } } },
        ],
      },
    };
    const r = parseViewFilters(view);
    expect(r.filters).toEqual([]);
    expect(r.warnings[0]).toMatch(/date_is_within/);
  });
});

describe('matchesFilters', () => {
  it('enum_contains / enum_is / checkbox_is / relation_does_not_contain', () => {
    const r = row({ G: multi('G', ['A', 'B']), T: sel('T', 'Libre'), C: check('C', true), E: rel('E', ['aaaa-1']) });
    expect(matchesFilters(r, [{ property: 'G', operator: 'enum_contains', value: 'B' }])).toBe(true);
    expect(matchesFilters(r, [{ property: 'G', operator: 'enum_contains', value: 'C' }])).toBe(false);
    expect(matchesFilters(r, [{ property: 'T', operator: 'enum_is', value: 'Libre' }])).toBe(true);
    expect(matchesFilters(r, [{ property: 'T', operator: 'enum_is_not', value: 'Libre' }])).toBe(false);
    expect(matchesFilters(r, [{ property: 'C', operator: 'checkbox_is', value: true }])).toBe(true);
    expect(matchesFilters(r, [{ property: 'C', operator: 'checkbox_is', value: 'false' }])).toBe(false);
    expect(matchesFilters(r, [{ property: 'E', operator: 'relation_does_not_contain', value: 'aaaa1' }])).toBe(false);
    expect(matchesFilters(r, [{ property: 'E', operator: 'relation_contains', value: 'aaaa-1' }])).toBe(true);
  });

  it('propiedad inexistente → no coincide en filtros positivos', () => {
    expect(matchesFilters(row({}), [{ property: 'Z', operator: 'enum_is', value: 'A' }])).toBe(false);
  });

  it('separa torneos de una base compartida (datos reales F7001)', () => {
    const rows = f7.rows as OfficialRow[];
    const torneoId = 'K\\|`'; // id de "Torneo" en el esquema publicado de F7001
    const libre = rows.filter((r) => matchesFilters(r, [{ property: torneoId, operator: 'enum_is', value: 'Libre' }]));
    const gremio = rows.filter((r) => matchesFilters(r, [{ property: torneoId, operator: 'enum_is', value: 'Gremio' }]));
    expect(libre.length).toBeGreaterThan(0);
    expect(gremio.length).toBeGreaterThan(0);
    expect(libre.some((r) => gremio.includes(r))).toBe(false);
  });
});

describe('sortRows', () => {
  it('ordena como la vista de posiciones: PTS ↓, GD ↓, GF ↓, GC ↓, JL ↑ (datos reales)', () => {
    const sorts: ViewSort[] = [
      { property: 'vugL', direction: 'descending' },
      { property: 'vNr]', direction: 'descending' },
      { property: 'QMQa', direction: 'descending' },
      { property: 'IpGa', direction: 'descending' },
      { property: 'X?^F', direction: 'ascending' },
    ];
    const sorted = sortRows(veredal.rows as OfficialRow[], sorts);
    const pts = sorted.map((r) => (r.properties['PTS']!.formula as { number: number }).number);
    expect(pts).toEqual([...pts].sort((a, b) => b - a));
    expect(asText(findProp(sorted[0]!.properties, ALIASES.teamName))).toMatch(/\S/);
  });

  it('nulls al final y orden estable', () => {
    const a = row({ N: { id: 'N', type: 'number', number: null } });
    const b = row({ N: { id: 'N', type: 'number', number: 2 } });
    const c = row({ N: { id: 'N', type: 'number', number: 2 } });
    expect(sortRows([a, b, c], [{ property: 'N', direction: 'descending' }])).toEqual([b, c, a]);
  });
});

describe('filtros sobre rollups (any / every / none)', () => {
  const view = (operator: string, value: string) => ({
    format: {
      property_filters: [
        { filter: { property: 'e=?Z', filter: { operator, subfilter: { operator: 'enum_is', value: { type: 'exact', value } } } } },
      ],
    },
  });
  const row = (...names: string[]) =>
    ({
      id: 'r',
      properties: {
        Torneo: {
          id: encodeURIComponent('e=?Z'),
          type: 'rollup',
          rollup: { type: 'array', array: names.map((name) => ({ type: 'select', select: { name } })) },
        },
      },
    }) as unknown as OfficialRow;

  it('se leen con su cuantificador en vez de descartarse', () => {
    const { filters, warnings } = parseViewFilters(view('any', 'A') as never);
    expect(filters).toEqual([{ property: 'e=?Z', operator: 'enum_is', value: 'A', quantifier: 'any' }]);
    expect(warnings).toEqual([]);
  });

  it('any: algún valor cumple; every: todos; none: ninguno', () => {
    const any = parseViewFilters(view('any', 'A') as never).filters;
    expect(matchesFilters(row('A'), any)).toBe(true);
    expect(matchesFilters(row('B'), any)).toBe(false);
    expect(matchesFilters(row('B', 'A'), any)).toBe(true);
    expect(matchesFilters(row(), any)).toBe(false);
    const every = parseViewFilters(view('every', 'A') as never).filters;
    expect(matchesFilters(row('A', 'A'), every)).toBe(true);
    expect(matchesFilters(row('A', 'B'), every)).toBe(false);
    const none = parseViewFilters(view('none', 'A') as never).filters;
    expect(matchesFilters(row('B'), none)).toBe(true);
    expect(matchesFilters(row('A'), none)).toBe(false);
  });
});

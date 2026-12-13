/**
 * Espejo de vistas de Notion (research D4): filtros y orden de una vista enlazada, aplicados
 * sobre filas de la API oficial por id de propiedad.
 */
import type { NotionView } from './public-site';
import type { OfficialRow } from './official';
import { asBoolean, asComparable, asNumber, asRelationIds, asStrings, asText, propById } from './mapping';

export interface ViewFilter {
  property: string;
  operator: string;
  value: unknown;
  /** Filtros sobre rollups: "algún", "todos" o "ningún" valor cumple `operator` */
  quantifier?: 'any' | 'every' | 'none';
}

const QUANTIFIERS = new Set(['any', 'every', 'none']);

export interface ViewSort {
  property: string;
  direction: 'ascending' | 'descending';
}

const SUPPORTED = new Set([
  'enum_contains',
  'enum_does_not_contain',
  'enum_is',
  'enum_is_not',
  'checkbox_is',
  'checkbox_is_not',
  'relation_contains',
  'relation_does_not_contain',
  'string_is',
  'string_is_not',
  'string_contains',
  'string_does_not_contain',
  'number_equals',
  'number_does_not_equal',
  'number_greater_than',
  'number_less_than',
  'number_greater_than_or_equal_to',
  'number_less_than_or_equal_to',
  'is_empty',
  'is_not_empty',
]);
const NO_VALUE_OPERATORS = new Set(['is_empty', 'is_not_empty']);

interface RawCondition {
  operator?: string;
  value?: { value?: unknown };
  subfilter?: RawCondition;
}

interface RawFilterNode {
  property?: string;
  filter?: RawCondition;
  operator?: string;
  filters?: RawFilterNode[];
}

function collect(node: RawFilterNode | undefined, out: ViewFilter[], warnings: string[]): void {
  if (!node) return;
  if (Array.isArray(node.filters)) {
    if (node.operator && node.operator !== 'and') {
      warnings.push(`Grupo de filtros "${node.operator}" no soportado; se ignora`);
      return;
    }
    for (const f of node.filters) collect(f, out, warnings);
    return;
  }
  let condition = node.filter;
  let quantifier: ViewFilter['quantifier'];
  if (condition?.operator && QUANTIFIERS.has(condition.operator)) {
    // Filtro sobre rollup: { operator: 'any', subfilter: { operator: 'enum_is', value } }
    quantifier = condition.operator as ViewFilter['quantifier'];
    condition = condition.subfilter;
    if (!condition?.operator) {
      warnings.push(`Filtro "${quantifier}" sin condición; se ignora`);
      return;
    }
  }
  const operator = condition?.operator;
  if (!node.property || !operator) return;
  const hasValue = condition?.value && 'value' in condition.value;
  if (!hasValue && !NO_VALUE_OPERATORS.has(operator)) return; // filtro vacío en Notion: no aplica
  if (!SUPPORTED.has(operator)) {
    warnings.push(`Operador de filtro no soportado: ${operator}; se ignora`);
    return;
  }
  out.push({ property: node.property, operator, value: condition?.value?.value, ...(quantifier ? { quantifier } : {}) });
}

/** Extrae los filtros efectivos de una vista (property_filters + query2.filter). */
export function parseViewFilters(view: Pick<NotionView, 'format' | 'query2'> & { id?: string }): {
  filters: ViewFilter[];
  warnings: string[];
} {
  const filters: ViewFilter[] = [];
  const warnings: string[] = [];
  const pf = (view.format as { property_filters?: Array<{ filter?: RawFilterNode }> } | undefined)?.property_filters;
  for (const item of pf ?? []) collect(item.filter, filters, warnings);
  collect((view.query2 as { filter?: RawFilterNode } | undefined)?.filter, filters, warnings);
  return { filters, warnings };
}

export function parseViewSort(view: Pick<NotionView, 'query2'>): ViewSort[] {
  return (view.query2?.sort ?? []).filter((s) => s.property && s.direction);
}

const normId = (id: string) => id.replace(/-/g, '').toLowerCase();
const truthy = (v: unknown) => v === true || v === 'true';

function test(row: OfficialRow, f: ViewFilter): boolean {
  const p = propById(row.properties, f.property);
  const strings = asStrings(p);
  const value = typeof f.value === 'string' ? f.value : String(f.value ?? '');
  switch (f.operator) {
    case 'enum_contains':
    case 'enum_is':
      return strings.includes(value);
    case 'enum_does_not_contain':
    case 'enum_is_not':
      return !strings.includes(value);
    case 'checkbox_is':
      return asBoolean(p) === truthy(f.value);
    case 'checkbox_is_not':
      return asBoolean(p) !== truthy(f.value);
    case 'relation_contains':
      return asRelationIds(p).map(normId).includes(normId(value));
    case 'relation_does_not_contain':
      return !asRelationIds(p).map(normId).includes(normId(value));
    case 'string_is':
      return asText(p) === value;
    case 'string_is_not':
      return asText(p) !== value;
    case 'string_contains':
      return asText(p).toLowerCase().includes(value.toLowerCase());
    case 'string_does_not_contain':
      return !asText(p).toLowerCase().includes(value.toLowerCase());
    case 'is_empty':
      return asComparable(p) === null && asRelationIds(p).length === 0 && strings.length === 0;
    case 'is_not_empty':
      return !(asComparable(p) === null && asRelationIds(p).length === 0 && strings.length === 0);
    default: {
      const n = asNumber(p);
      const target = Number(f.value);
      if (n === null || Number.isNaN(target)) return false;
      switch (f.operator) {
        case 'number_equals':
          return n === target;
        case 'number_does_not_equal':
          return n !== target;
        case 'number_greater_than':
          return n > target;
        case 'number_less_than':
          return n < target;
        case 'number_greater_than_or_equal_to':
          return n >= target;
        case 'number_less_than_or_equal_to':
          return n <= target;
      }
      return true;
    }
  }
}

/**
 * Filtro con cuantificador sobre un rollup: evalúa la condición con cada valor del arreglo.
 * Sin cuantificador se evalúa la propiedad completa.
 */
function testQuantified(row: OfficialRow, f: ViewFilter): boolean {
  const p = propById(row.properties, f.property);
  const rollup = p?.type === 'rollup' ? (p.rollup as { type: string; array?: OfficialRow['properties'][string][] }) : null;
  if (!f.quantifier || !rollup || rollup.type !== 'array') return test(row, { ...f, quantifier: undefined });
  // Cada valor del rollup se evalúa como una fila que solo tiene esa propiedad.
  const items = (rollup.array ?? []).map((x) => ({ ...row, properties: { item: { ...x, id: p!.id } } }) as OfficialRow);
  const results = items.map((item) => test(item, { ...f, quantifier: undefined }));
  if (f.quantifier === 'any') return results.some(Boolean);
  if (f.quantifier === 'every') return results.every(Boolean);
  return !results.some(Boolean);
}

export function matchesFilters(row: OfficialRow, filters: ViewFilter[]): boolean {
  return filters.every((f) => testQuantified(row, f));
}

/** Orden estable según la vista; valores nulos siempre al final. */
export function sortRows(rows: OfficialRow[], sorts: ViewSort[]): OfficialRow[] {
  if (sorts.length === 0) return [...rows];
  const keyed = rows.map((row, index) => ({
    row,
    index,
    keys: sorts.map((s) => asComparable(propById(row.properties, s.property))),
  }));
  keyed.sort((a, b) => {
    for (let i = 0; i < sorts.length; i++) {
      const x = a.keys[i] ?? null;
      const y = b.keys[i] ?? null;
      if (x === y) continue;
      if (x === null) return 1;
      if (y === null) return -1;
      const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es');
      if (cmp !== 0) return sorts[i]!.direction === 'descending' ? -cmp : cmp;
    }
    return a.index - b.index;
  });
  return keyed.map((k) => k.row);
}

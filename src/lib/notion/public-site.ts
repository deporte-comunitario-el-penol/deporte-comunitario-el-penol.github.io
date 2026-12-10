/**
 * Cliente del endpoint del sitio publicado de Notion (`<sitio>.notion.site/api/v3`).
 *
 * Solo se usa para DESCUBRIR estructura (páginas, bloques, vistas, ids de colecciones).
 * No entrega valores de fórmulas/rollups: esos vienen de la API oficial (official.ts).
 * Ver research D1. Es un endpoint no oficial: se identifica honestamente y nunca imita
 * a un navegador ni a otras herramientas.
 */

export const USER_AGENT = 'inderpe-tournaments-build/0.1 (lectura de pagina publica de Notion)';

export interface NotionBlock {
  id: string;
  type: string;
  properties?: Record<string, unknown>;
  format?: Record<string, unknown>;
  content?: string[];
  parent_id?: string;
  parent_table?: string;
  collection_id?: string;
  view_ids?: string[];
  alive?: boolean;
  [key: string]: unknown;
}

export interface NotionCollection {
  id: string;
  name?: unknown;
  schema?: Record<string, { name: string; type: string }>;
  parent_id?: string;
  [key: string]: unknown;
}

export interface NotionView {
  id: string;
  type?: string;
  format?: { collection_pointer?: { id: string; table: string; spaceId?: string } } & Record<
    string,
    unknown
  >;
  query2?: { sort?: Array<{ property: string; direction: 'ascending' | 'descending' }> } & Record<
    string,
    unknown
  >;
  [key: string]: unknown;
}

export interface RecordMap {
  block: Record<string, NotionBlock>;
  collection: Record<string, NotionCollection>;
  collection_view: Record<string, NotionView>;
}

export class PublicSiteError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'PublicSiteError';
  }
}

/**
 * Notion envuelve los registros como `{ value: X }` o, en respuestas recientes,
 * `{ value: { value: X, role } }`. Devuelve siempre `X` (o `undefined`).
 */
export function unwrapRecord<T>(record: unknown): T | undefined {
  if (!record || typeof record !== 'object') return undefined;
  let v: unknown = (record as { value?: unknown }).value;
  if (v && typeof v === 'object' && 'value' in v && typeof (v as { value: unknown }).value === 'object') {
    v = (v as { value: unknown }).value;
  }
  return (v ?? undefined) as T | undefined;
}

function normalizeTable<T>(table: unknown): Record<string, T> {
  const out: Record<string, T> = {};
  if (!table || typeof table !== 'object') return out;
  for (const [id, rec] of Object.entries(table as Record<string, unknown>)) {
    const v = unwrapRecord<T>(rec);
    if (v) out[id] = v;
  }
  return out;
}

/** Convierte un `recordMap` crudo en tablas planas sin envoltorios. */
export function normalizeRecordMap(raw: unknown): RecordMap {
  const rm = (raw ?? {}) as Record<string, unknown>;
  return {
    block: normalizeTable<NotionBlock>(rm.block),
    collection: normalizeTable<NotionCollection>(rm.collection),
    collection_view: normalizeTable<NotionView>(rm.collection_view),
  };
}

export function mergeRecordMaps(target: RecordMap, source: RecordMap): RecordMap {
  Object.assign(target.block, source.block);
  Object.assign(target.collection, source.collection);
  Object.assign(target.collection_view, source.collection_view);
  return target;
}

/** Convierte un id de 32 hex en formato UUID con guiones. */
export function toUuid(id: string): string {
  const hex = id.replace(/-/g, '');
  if (!/^[0-9a-f]{32}$/i.test(hex)) return id;
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export interface PublicSiteClientOptions {
  /** p. ej. https://coconut-taste-bfe.notion.site */
  siteUrl: string;
  fetchImpl?: typeof fetch;
  retries?: number;
  /** Pausa base entre reintentos (ms). */
  backoffMs?: number;
}

export class PublicSiteClient {
  private readonly api: string;
  private readonly fetchImpl: typeof fetch;
  private readonly retries: number;
  private readonly backoffMs: number;

  constructor(opts: PublicSiteClientOptions) {
    this.api = `${opts.siteUrl.replace(/\/$/, '')}/api/v3`;
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.retries = opts.retries ?? 3;
    this.backoffMs = opts.backoffMs ?? 800;
  }

  private async post<T>(endpoint: string, body: unknown): Promise<T> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.retries; attempt++) {
      try {
        const res = await this.fetchImpl(`${this.api}/${endpoint}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'user-agent': USER_AGENT },
          body: JSON.stringify(body),
        });
        if (res.ok) return (await res.json()) as T;
        // 4xx (salvo 429) no se reintenta: es un rechazo, no un fallo transitorio.
        if (res.status !== 429 && res.status < 500) {
          throw new PublicSiteError(`${endpoint} respondió ${res.status}`, res.status);
        }
        lastError = new PublicSiteError(`${endpoint} respondió ${res.status}`, res.status);
      } catch (err) {
        if (err instanceof PublicSiteError && err.status && err.status !== 429 && err.status < 500) {
          throw err;
        }
        lastError = err;
      }
      if (attempt < this.retries) {
        await new Promise((r) => setTimeout(r, this.backoffMs * 2 ** attempt));
      }
    }
    throw lastError instanceof Error ? lastError : new PublicSiteError(String(lastError));
  }

  /** Carga una página completa (todos sus chunks) y devuelve su recordMap normalizado. */
  async loadPage(pageId: string): Promise<RecordMap> {
    const result: RecordMap = { block: {}, collection: {}, collection_view: {} };
    let cursor: { stack: unknown[] } = { stack: [] };
    for (let chunkNumber = 0; chunkNumber < 50; chunkNumber++) {
      const res = await this.post<{ recordMap?: unknown; cursor?: { stack: unknown[] } }>(
        'loadPageChunk',
        { pageId: toUuid(pageId), limit: 100, cursor, chunkNumber, verticalColumns: false },
      );
      mergeRecordMaps(result, normalizeRecordMap(res.recordMap));
      cursor = res.cursor ?? { stack: [] };
      if (!cursor.stack || cursor.stack.length === 0) break;
    }
    return result;
  }

  /** Obtiene registros sueltos (bloques, vistas, colecciones) por id. */
  async getRecords(
    pointers: Array<{ table: 'block' | 'collection' | 'collection_view'; id: string }>,
  ): Promise<RecordMap> {
    if (pointers.length === 0) return { block: {}, collection: {}, collection_view: {} };
    const res = await this.post<{ recordMap?: unknown }>('syncRecordValuesMain', {
      requests: pointers.map((p) => ({ pointer: { table: p.table, id: toUuid(p.id) }, version: -1 })),
    });
    return normalizeRecordMap(res.recordMap);
  }
}

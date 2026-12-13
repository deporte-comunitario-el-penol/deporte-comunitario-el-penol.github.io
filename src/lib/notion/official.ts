/**
 * Cliente de la API oficial de Notion (research D2). Solo lectura.
 * - Consulta data sources por id (= id de colección del sitio publicado).
 * - Cola con máximo ~3 peticiones por segundo y reintentos ante 429/5xx.
 * - El token solo se lee de NOTION_TOKEN y nunca se registra.
 */
import { Client, APIErrorCode, isNotionClientError } from '@notionhq/client';

export interface OfficialProperty {
  id: string;
  type: string;
  [key: string]: unknown;
}

/** Bloque de la API oficial: `type` y el cuerpo bajo esa misma clave. */
export interface OfficialBlock {
  id: string;
  type: string;
  has_children?: boolean;
  [key: string]: unknown;
}

export interface OfficialRow {
  id: string;
  properties: Record<string, OfficialProperty>;
}

export interface OfficialDataSource {
  id: string;
  properties: Record<string, { id: string; name?: string; type: string }>;
}

export interface OfficialClientOptions {
  token?: string;
  minIntervalMs?: number;
  retries?: number;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class OfficialClient {
  private readonly client: Client;
  private readonly minIntervalMs: number;
  private readonly retries: number;
  private last = 0;
  private chain: Promise<unknown> = Promise.resolve();

  constructor(opts: OfficialClientOptions = {}) {
    const token = opts.token ?? process.env.NOTION_TOKEN;
    if (!token) throw new Error('Falta NOTION_TOKEN (variable de entorno)');
    this.client = new Client({ auth: token, logger: () => {} });
    this.minIntervalMs = opts.minIntervalMs ?? 350;
    this.retries = opts.retries ?? 4;
  }

  /** Serializa las llamadas respetando el intervalo mínimo y reintenta fallos transitorios. */
  private schedule<T>(fn: () => Promise<T>): Promise<T> {
    const run = async (): Promise<T> => {
      for (let attempt = 0; ; attempt++) {
        const wait = this.last + this.minIntervalMs - Date.now();
        if (wait > 0) await sleep(wait);
        this.last = Date.now();
        try {
          return await fn();
        } catch (err) {
          const transient =
            isNotionClientError(err) &&
            (err.code === APIErrorCode.RateLimited ||
              err.code === APIErrorCode.InternalServerError ||
              err.code === APIErrorCode.ServiceUnavailable ||
              ('status' in err && typeof err.status === 'number' && err.status >= 500));
          if (!transient || attempt >= this.retries) throw err;
          await sleep(1000 * 2 ** attempt);
        }
      }
    };
    const next = this.chain.then(run, run);
    this.chain = next.catch(() => undefined);
    return next;
  }

  async retrieveDataSource(id: string): Promise<OfficialDataSource> {
    const ds = await this.schedule(() => this.client.dataSources.retrieve({ data_source_id: id }));
    return ds as unknown as OfficialDataSource;
  }

  /**
   * URL temporal de un bloque de archivo o PDF (p. ej. el reglamento). Notion la firma por ~1 h:
   * se descarga en el build, nunca se publica tal cual.
   */
  async fileUrl(blockId: string): Promise<string | null> {
    const block = (await this.schedule(() => this.client.blocks.retrieve({ block_id: blockId }))) as unknown as Record<
      string,
      unknown
    > & { type?: string };
    const body = block.type ? (block[block.type] as { type?: string; file?: { url?: string }; external?: { url?: string } }) : undefined;
    if (!body) return null;
    return (body.type === 'external' ? body.external?.url : body.file?.url) ?? null;
  }

  /** Un bloque de la API oficial (contenido libre de la portada o de un torneo). */
  async retrieveBlock(id: string): Promise<OfficialBlock> {
    return (await this.schedule(() => this.client.blocks.retrieve({ block_id: id }))) as unknown as OfficialBlock;
  }

  /** Hijos de un bloque (paginado). */
  async listChildren(id: string): Promise<OfficialBlock[]> {
    const out: OfficialBlock[] = [];
    let cursor: string | undefined;
    do {
      const res = await this.schedule(() => this.client.blocks.children.list({ block_id: id, page_size: 100, start_cursor: cursor }));
      out.push(...(res.results as unknown as OfficialBlock[]));
      cursor = res.has_more ? (res.next_cursor ?? undefined) : undefined;
    } while (cursor);
    return out;
  }

  /** Todas las filas de un data source (paginado). */
  async queryAll(id: string): Promise<OfficialRow[]> {
    const rows: OfficialRow[] = [];
    let cursor: string | undefined;
    do {
      const res = await this.schedule(() =>
        this.client.dataSources.query({ data_source_id: id, page_size: 100, start_cursor: cursor }),
      );
      for (const r of res.results) {
        if ('properties' in r) rows.push({ id: r.id, properties: r.properties as Record<string, OfficialProperty> });
      }
      cursor = res.has_more ? (res.next_cursor ?? undefined) : undefined;
    } while (cursor);
    return rows;
  }
}

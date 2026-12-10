import { describe, expect, it, vi } from 'vitest';
import {
  normalizeRecordMap,
  unwrapRecord,
  toUuid,
  PublicSiteClient,
  PublicSiteError,
  USER_AGENT,
} from '@/lib/notion/public-site';
import home from '../fixtures/notion/public-home.json';

describe('normalización de registros', () => {
  it('desenvuelve { value } y { value: { value } }', () => {
    expect(unwrapRecord({ value: { id: 'a', type: 'text' } })).toEqual({ id: 'a', type: 'text' });
    expect(unwrapRecord({ value: { value: { id: 'b' }, role: 'reader' } })).toEqual({ id: 'b' });
    expect(unwrapRecord(null)).toBeUndefined();
    expect(unwrapRecord({})).toBeUndefined();
  });

  it('normaliza bloques, colecciones y vistas', () => {
    const rm = normalizeRecordMap({
      block: { a: { value: { value: { id: 'a', type: 'page' } } } },
      collection: { c: { value: { id: 'c', schema: {} } } },
      collection_view: { v: { value: { value: { id: 'v', type: 'table' } } }, empty: {} },
    });
    expect(rm.block.a?.type).toBe('page');
    expect(rm.collection.c?.id).toBe('c');
    expect(rm.collection_view.v?.type).toBe('table');
    expect(rm.collection_view.empty).toBeUndefined();
  });

  it('los fixtures grabados ya están normalizados (sin envoltorios)', () => {
    const root = (home as { block: Record<string, { type: string }> }).block['7d61d80c-9ee8-4bd4-b7c3-c0026115501a'];
    expect(root?.type).toBe('page');
  });

  it('convierte ids a formato UUID', () => {
    expect(toUuid('7d61d80c9ee84bd4b7c3c0026115501a')).toBe('7d61d80c-9ee8-4bd4-b7c3-c0026115501a');
    expect(toUuid('7d61d80c-9ee8-4bd4-b7c3-c0026115501a')).toBe('7d61d80c-9ee8-4bd4-b7c3-c0026115501a');
  });
});

describe('PublicSiteClient', () => {
  it('envía el User-Agent honesto y une los chunks', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ recordMap: { block: { a: { value: { id: 'a' } } } }, cursor: { stack: [[1]] } })),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ recordMap: { block: { b: { value: { id: 'b' } } } }, cursor: { stack: [] } })),
      );
    const client = new PublicSiteClient({ siteUrl: 'https://x.notion.site', fetchImpl, backoffMs: 0 });
    const rm = await client.loadPage('a');
    expect(Object.keys(rm.block).sort()).toEqual(['a', 'b']);
    const headers = fetchImpl.mock.calls[0]![1].headers as Record<string, string>;
    expect(headers['user-agent']).toBe(USER_AGENT);
  });

  it('no reintenta un 403 y lo reporta', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('no', { status: 403 }));
    const client = new PublicSiteClient({ siteUrl: 'https://x.notion.site', fetchImpl, backoffMs: 0 });
    await expect(client.loadPage('a')).rejects.toBeInstanceOf(PublicSiteError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('reintenta errores 5xx', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response('x', { status: 502 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ recordMap: {}, cursor: { stack: [] } })));
    const client = new PublicSiteClient({ siteUrl: 'https://x.notion.site', fetchImpl, backoffMs: 0 });
    await client.loadPage('a');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

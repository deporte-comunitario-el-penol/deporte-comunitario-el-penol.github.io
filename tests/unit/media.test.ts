import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { MediaStore } from '@/lib/notion/media';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'media-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const png = (w: number, h: number) =>
  sharp({ create: { width: w, height: h, channels: 3, background: '#15803d' } }).png().toBuffer();

function fetchReturning(body: Buffer | string, contentType: string) {
  return vi.fn().mockImplementation(async () => new Response(body as BodyInit, { headers: { 'content-type': contentType } }));
}

describe('MediaStore', () => {
  it('convierte imágenes a WebP con ancho máximo y nombre por hash', async () => {
    const fetchImpl = fetchReturning(await png(2400, 1200), 'image/png');
    const store = new MediaStore({ outDir: dir, fetchImpl, maxWidth: 1200 });
    const img = await store.image('https://files.notion.so/a.png?sig=1');
    expect(img.src).toMatch(/^\/media\/[0-9a-f]{16}\.webp$/);
    expect(img.width).toBe(1200);
    expect(img.height).toBe(600);
    expect(await readdir(dir)).toEqual([img.src.replace('/media/', '')]);
  });

  it('deduplica el mismo contenido aunque cambie la URL firmada', async () => {
    const buf = await png(100, 50);
    const fetchImpl = fetchReturning(buf, 'image/png');
    const store = new MediaStore({ outDir: dir, fetchImpl });
    const a = await store.image('https://x/a.png?sig=1');
    const b = await store.image('https://x/a.png?sig=2');
    expect(a.src).toBe(b.src);
    expect((await readdir(dir)).length).toBe(1);
  });

  it('guarda archivos (PDF) con su extensión y devuelve tamaño', async () => {
    const fetchImpl = fetchReturning(Buffer.from('%PDF-1.4 hola'), 'application/pdf');
    const store = new MediaStore({ outDir: dir, fetchImpl });
    const f = await store.file('https://x/reglamento?sig=1', 'Reglamento 2026.pdf');
    expect(f.src).toMatch(/^\/media\/[0-9a-f]{16}\.pdf$/);
    expect(f.size).toBe(13);
  });

  it('infiere la extensión del nombre si el tipo es genérico', async () => {
    const fetchImpl = fetchReturning(Buffer.from('abc'), 'application/octet-stream');
    const store = new MediaStore({ outDir: dir, fetchImpl });
    expect((await store.file('https://x/y', 'datos.xlsx')).src).toMatch(/\.xlsx$/);
  });

  it('falla con un error claro si la descarga falla', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('no', { status: 403 }));
    const store = new MediaStore({ outDir: dir, fetchImpl });
    await expect(store.file('https://x/y', 'a.pdf')).rejects.toThrow(/403/);
  });
});

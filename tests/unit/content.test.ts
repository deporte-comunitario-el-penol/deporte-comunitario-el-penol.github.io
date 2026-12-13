import { describe, expect, it } from 'vitest';
import { buildSection, cleanTitle, convertBlocks, sectionKind, toRichText, videoInfo, type ContentDeps } from '@/lib/notion/content';
import type { OfficialBlock } from '@/lib/notion/official';
import { ContentSectionSchema } from '@/lib/domain/schema';

const rt = (text: string, extra: Record<string, unknown> = {}) => ({
  plain_text: text,
  href: null,
  annotations: { bold: false, italic: false, underline: false, strikethrough: false, code: false },
  ...extra,
});
const block = (id: string, type: string, body: Record<string, unknown>, has_children = false): OfficialBlock => ({
  id,
  type,
  has_children,
  [type]: body,
});
const s3 = (name: string) => ({ type: 'file', file: { url: `https://s3.example/${name}?X-Amz-Signature=x` } });

function deps(children: Record<string, OfficialBlock[]> = {}, meta: Record<string, { title: string; description: string }> = {}) {
  const warnings: string[] = [];
  const d: ContentDeps = {
    children: async (id) => children[id] ?? [],
    image: async (url) => ({ src: `/media/${url.split('/').pop()!.split('?')[0]}.webp`, width: 800, height: 600 }),
    file: async (_url, name) => ({ src: `/media/${name}`, size: 2048 }),
    bookmarkMeta: (id) => meta[id],
    warn: (m) => warnings.push(m),
  };
  return { d, warnings };
}

describe('contenido libre de Notion → ContentBlock', () => {
  it('texto enriquecido con formato y enlaces; vacíos fuera', () => {
    expect(
      toRichText([
        rt('Hola ', { annotations: { bold: true } }),
        rt('aquí', { href: 'https://x.co' }),
        rt(''),
      ]),
    ).toEqual([{ text: 'Hola ', bold: true }, { text: 'aquí', href: 'https://x.co' }]);
  });

  it('caso real de la portada: "Síguenos en Facebook:" + marcador con título del sitio publicado', async () => {
    const { d } = deps({}, { bm: { title: 'Fuerza Deportiva El Peñol', description: 'página deportiva' } });
    const section = await buildSection(
      {
        id: 'h',
        title: 'Noticias 📰',
        slug: 'noticias',
        blocks: [
          block('p', 'paragraph', { rich_text: [rt('Síguenos en Facebook:')] }),
          block('bm', 'bookmark', { url: 'https://www.facebook.com/share/1Eqocn2Vtv/', caption: [] }),
          block('vacio', 'paragraph', { rich_text: [] }),
        ],
      },
      d,
    );
    expect(section).toEqual({
      id: 'h',
      title: 'Noticias',
      slug: 'noticias',
      kind: 'news',
      blocks: [
        { type: 'paragraph', text: [{ text: 'Síguenos en Facebook:' }] },
        { type: 'link', url: 'https://www.facebook.com/share/1Eqocn2Vtv/', title: 'Fuerza Deportiva El Peñol', description: 'página deportiva' },
      ],
    });
    expect(() => ContentSectionSchema.parse(section)).not.toThrow();
  });

  it('caso real de Patrocina: columnas con imágenes descargadas y alt por título de sección', async () => {
    const { d } = deps({
      cl: [block('c1', 'column', {}, true), block('c2', 'column', {}, true)],
      c1: [block('i1', 'image', { ...s3('logo1.jpg'), caption: [] }), block('e', 'paragraph', { rich_text: [] })],
      c2: [block('i2', 'image', { ...s3('logo2.jpg'), caption: [rt('INDERPE')] })],
    });
    const section = await buildSection({ id: 'p', title: 'Patrocina', slug: 'patrocina', blocks: [block('cl', 'column_list', {}, true)] }, d);
    expect(section?.kind).toBe('sponsors');
    expect(section?.blocks).toEqual([
      {
        type: 'columns',
        columns: [
          [{ type: 'image', src: '/media/logo1.jpg.webp', width: 800, height: 600, caption: null, alt: 'Patrocina' }],
          [{ type: 'image', src: '/media/logo2.jpg.webp', width: 800, height: 600, caption: [{ text: 'INDERPE' }], alt: 'INDERPE' }],
        ],
      },
    ]);
  });

  it('listas consecutivas se agrupan, con hijos anidados', async () => {
    const { d } = deps({ b2: [block('n1', 'numbered_list_item', { rich_text: [rt('sub')] })] });
    const out = await convertBlocks(
      [
        block('b1', 'bulleted_list_item', { rich_text: [rt('uno')] }),
        block('b2', 'bulleted_list_item', { rich_text: [rt('dos')] }, true),
        block('n2', 'numbered_list_item', { rich_text: [rt('tres')] }),
      ],
      { deps: d, sectionTitle: null },
    );
    expect(out).toEqual([
      {
        type: 'list',
        ordered: false,
        items: [
          { text: [{ text: 'uno' }] },
          { text: [{ text: 'dos' }], children: [{ type: 'list', ordered: true, items: [{ text: [{ text: 'sub' }] }] }] },
        ],
      },
      { type: 'list', ordered: true, items: [{ text: [{ text: 'tres' }] }] },
    ]);
  });

  it('video de YouTube/Facebook con embedUrl; otro proveedor sin él; archivo descargado', async () => {
    expect(videoInfo('https://youtu.be/abc123')).toEqual({ provider: 'youtube', embedUrl: 'https://www.youtube-nocookie.com/embed/abc123' });
    expect(videoInfo('https://www.facebook.com/watch/?v=1').provider).toBe('facebook');
    expect(videoInfo('https://vimeo.com/1')).toEqual({ provider: 'other', embedUrl: null });
    const { d } = deps();
    const out = await convertBlocks(
      [
        block('v', 'video', { type: 'external', external: { url: 'https://www.youtube.com/watch?v=xyz' } }),
        block('f', 'pdf', { ...s3('a.pdf'), name: 'Calendario.pdf' }),
      ],
      { deps: d, sectionTitle: null },
    );
    expect(out).toEqual([
      { type: 'video', url: 'https://www.youtube.com/watch?v=xyz', provider: 'youtube', embedUrl: 'https://www.youtube-nocookie.com/embed/xyz' },
      { type: 'file', src: '/media/Calendario.pdf', name: 'Calendario.pdf', size: 2048 },
    ]);
  });

  it('no soportado: con URL → enlace; sin URL → se omite con aviso; sección vacía → null', async () => {
    const { d, warnings } = deps();
    const out = await convertBlocks(
      [block('x', 'audio_raro', { url: 'https://ejemplo.co/a' }), block('y', 'table', {})],
      { deps: d, sectionTitle: null },
    );
    expect(out).toEqual([{ type: 'link', url: 'https://ejemplo.co/a', title: null, description: null }]);
    expect(warnings).toEqual(['Bloque "table" no soportado; se omite']);
    expect(await buildSection({ id: 's', title: 'Vacía', slug: 'vacia', blocks: [block('e', 'paragraph', { rich_text: [] })] }, d)).toBeNull();
  });

  it('tipo de sección por título y títulos sin emojis', () => {
    expect(sectionKind('Patrocinadores')).toBe('sponsors');
    expect(sectionKind('Noticias 📰')).toBe('news');
    expect(sectionKind('Inscripciones')).toBe('generic');
    expect(cleanTitle('Noticias 📰')).toBe('Noticias');
    expect(cleanTitle('⚽️ Copa ⚽️')).toBe('Copa');
  });
});

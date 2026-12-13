/**
 * Contenido libre de Notion (secciones de la portada como Noticias o Patrocina, e información de
 * cada torneo) → `ContentBlock[]` (research D14; FR-025, FR-026). Nada del contenido es fijo:
 * se convierte bloque por bloque lo que el administrador ponga en Notion.
 *
 * Los bloques salen de la API oficial (URLs de archivos firmadas); imágenes y archivos se
 * descargan a /media/ porque esas URLs caducan. Del sitio publicado solo se toma el título y la
 * descripción que Notion calcula para los marcadores (bookmarks), que la API oficial no expone.
 */
import type { ContentBlock, ContentSection, RichText } from '../domain/schema';
import type { OfficialBlock } from './official';

export interface ContentDeps {
  children(id: string): Promise<OfficialBlock[]>;
  image(url: string): Promise<{ src: string; width: number; height: number }>;
  file(url: string, name: string): Promise<{ src: string; size: number }>;
  /** Título y descripción del marcador según el sitio publicado, si los hay. */
  bookmarkMeta?(id: string): { title: string | null; description: string | null } | undefined;
  warn(message: string): void;
}

interface RawRich {
  plain_text?: string;
  href?: string | null;
  annotations?: { bold?: boolean; italic?: boolean; underline?: boolean; strikethrough?: boolean; code?: boolean };
}

export function toRichText(raw: unknown): RichText {
  if (!Array.isArray(raw)) return [];
  return (raw as RawRich[])
    .filter((r) => (r.plain_text ?? '') !== '')
    .map((r) => {
      const a = r.annotations ?? {};
      return {
        text: r.plain_text ?? '',
        ...(a.bold ? { bold: true } : {}),
        ...(a.italic ? { italic: true } : {}),
        ...(a.underline ? { underline: true } : {}),
        ...(a.strikethrough ? { strike: true } : {}),
        ...(a.code ? { code: true } : {}),
        ...(r.href ? { href: r.href } : {}),
      };
    });
}

export const plain = (rt: RichText) => rt.map((r) => r.text).join('').trim();

/** Tipo de sección según su título (data-model `ContentSection.kind`). */
export function sectionKind(title: string | null): ContentSection['kind'] {
  const t = (title ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (/patrocin|aliad/.test(t)) return 'sponsors';
  if (/noticia/.test(t)) return 'news';
  return 'generic';
}

/** Título legible: sin emojis decorativos al final ("Noticias 📰" → "Noticias"). */
export function cleanTitle(title: string): string {
  return title.replace(/[\p{Extended_Pictographic}️‍]+/gu, '').replace(/\s+/g, ' ').trim();
}

export function videoInfo(url: string): { provider: 'youtube' | 'facebook' | 'other'; embedUrl: string | null } {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be' || host.endsWith('youtube.com')) {
      const id = host === 'youtu.be' ? u.pathname.slice(1) : (u.searchParams.get('v') ?? u.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1]);
      return { provider: 'youtube', embedUrl: id ? `https://www.youtube-nocookie.com/embed/${id}` : null };
    }
    if (host.endsWith('facebook.com') || host === 'fb.watch') {
      return { provider: 'facebook', embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}` };
    }
  } catch {
    /* URL inválida */
  }
  return { provider: 'other', embedUrl: null };
}

type FileBody = { type?: string; file?: { url?: string }; external?: { url?: string }; caption?: unknown; name?: string };
const fileUrl = (b: FileBody | undefined) => (b?.type === 'external' ? b.external?.url : b?.file?.url) ?? null;

interface Ctx {
  deps: ContentDeps;
  /** Para el `alt` por defecto de las imágenes */
  sectionTitle: string | null;
}

async function convertOne(block: OfficialBlock, ctx: Ctx): Promise<ContentBlock[]> {
  const body = (block[block.type] ?? {}) as Record<string, unknown>;
  const kids = async () => (block.has_children ? convertBlocks(await ctx.deps.children(block.id), ctx) : []);
  switch (block.type) {
    case 'paragraph': {
      const text = toRichText(body.rich_text);
      return text.length > 0 ? [{ type: 'paragraph', text }] : [];
    }
    case 'heading_1':
    case 'heading_2':
    case 'heading_3': {
      const text = toRichText(body.rich_text);
      const level = (Number(block.type.slice(-1)) + 1) as 2 | 3 | 4;
      return text.length > 0 ? [{ type: 'heading', level, text }, ...(await kids())] : [];
    }
    case 'quote': {
      const text = toRichText(body.rich_text);
      return text.length > 0 ? [{ type: 'quote', text }] : [];
    }
    case 'callout': {
      const icon = (body.icon as { type?: string; emoji?: string } | null)?.emoji ?? null;
      const text = toRichText(body.rich_text);
      const children = [...(text.length ? [{ type: 'paragraph', text } as ContentBlock] : []), ...(await kids())];
      return children.length > 0 ? [{ type: 'callout', icon, children }] : [];
    }
    case 'divider':
      return [{ type: 'divider' }];
    case 'image': {
      const url = fileUrl(body as FileBody);
      if (!url) return [];
      const caption = toRichText(body.caption);
      const stored = await ctx.deps.image(url);
      return [
        {
          type: 'image',
          src: stored.src,
          width: stored.width,
          height: stored.height,
          caption: caption.length ? caption : null,
          alt: plain(caption) || ctx.sectionTitle || 'Imagen',
        },
      ];
    }
    case 'video':
    case 'embed': {
      const url = block.type === 'embed' ? (body.url as string | undefined) : fileUrl(body as FileBody);
      if (!url) return [];
      const info = videoInfo(url);
      if (block.type === 'embed' && info.provider === 'other') return [{ type: 'link', url, title: null, description: null }];
      return [{ type: 'video', url, ...info }];
    }
    case 'file':
    case 'pdf': {
      const url = fileUrl(body as FileBody);
      if (!url) return [];
      const name = (body as FileBody).name || plain(toRichText(body.caption)) || 'Archivo';
      const stored = await ctx.deps.file(url, name);
      return [{ type: 'file', src: stored.src, name, size: stored.size }];
    }
    case 'bookmark':
    case 'link_preview': {
      const url = body.url as string | undefined;
      if (!url) return [];
      const meta = ctx.deps.bookmarkMeta?.(block.id);
      const caption = plain(toRichText(body.caption));
      return [{ type: 'link', url, title: meta?.title || caption || null, description: meta?.description ?? null }];
    }
    case 'column_list': {
      const columns: ContentBlock[][] = [];
      for (const col of block.has_children ? await ctx.deps.children(block.id) : []) {
        const blocks = col.has_children ? await convertBlocks(await ctx.deps.children(col.id), ctx) : [];
        if (blocks.length > 0) columns.push(blocks);
      }
      if (columns.length === 0) return [];
      return columns.length === 1 ? columns[0]! : [{ type: 'columns', columns }];
    }
    case 'toggle':
    case 'synced_block':
    case 'column':
      return kids();
    default: {
      const url = typeof body.url === 'string' ? body.url : null;
      if (url) return [{ type: 'link', url, title: null, description: null }];
      ctx.deps.warn(`Bloque "${block.type}" no soportado; se omite`);
      return [];
    }
  }
}

const LIST_TYPES: Record<string, boolean> = { bulleted_list_item: false, numbered_list_item: true, to_do: false };

/** Convierte bloques hermanos; agrupa los ítems de lista consecutivos en una sola lista. */
export async function convertBlocks(blocks: OfficialBlock[], ctx: Ctx): Promise<ContentBlock[]> {
  const out: ContentBlock[] = [];
  for (const b of blocks) {
    if (b.type in LIST_TYPES) {
      const ordered = LIST_TYPES[b.type]!;
      const body = (b[b.type] ?? {}) as Record<string, unknown>;
      const children = b.has_children ? await convertBlocks(await ctx.deps.children(b.id), ctx) : [];
      const item = { text: toRichText(body.rich_text), ...(children.length ? { children } : {}) };
      const last = out.at(-1);
      if (last?.type === 'list' && last.ordered === ordered) last.items.push(item);
      else out.push({ type: 'list', ordered, items: [item] });
      continue;
    }
    try {
      out.push(...(await convertOne(b, ctx)));
    } catch (e) {
      ctx.deps.warn(`No se pudo convertir un bloque "${b.type}": ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return out;
}

/** Sección de contenido a partir de su título y sus bloques; null si queda vacía. */
export async function buildSection(
  input: { id: string; title: string | null; slug: string; blocks: OfficialBlock[] },
  deps: ContentDeps,
): Promise<ContentSection | null> {
  const title = input.title ? cleanTitle(input.title) || null : null;
  const blocks = await convertBlocks(input.blocks, { deps, sectionTitle: title });
  if (blocks.length === 0) return null;
  return { id: input.id, title, slug: input.slug, kind: sectionKind(title), blocks };
}

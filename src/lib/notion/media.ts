/**
 * Descarga de archivos de Notion (URLs firmadas que caducan) a public/media/ (research D8).
 * - Nombre por hash del contenido (deduplica y es estable entre builds).
 * - Imágenes → WebP con ancho máximo; otros archivos se guardan tal cual.
 */
import { createHash } from 'node:crypto';
import { mkdir, writeFile, access } from 'node:fs/promises';
import { join, extname } from 'node:path';
import sharp from 'sharp';

export interface StoredImage {
  src: string;
  width: number;
  height: number;
}

export interface StoredFile {
  src: string;
  size: number;
}

export interface MediaStoreOptions {
  outDir: string;
  fetchImpl?: typeof fetch;
  maxWidth?: number;
  /** Prefijo público de las rutas devueltas. */
  publicPrefix?: string;
}

const EXT_BY_TYPE: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
};

export class MediaStore {
  private readonly outDir: string;
  private readonly fetchImpl: typeof fetch;
  private readonly maxWidth: number;
  private readonly prefix: string;
  private readonly cache = new Map<string, Promise<unknown>>();

  constructor(opts: MediaStoreOptions) {
    this.outDir = opts.outDir;
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.maxWidth = opts.maxWidth ?? 1200;
    this.prefix = opts.publicPrefix ?? '/media/';
  }

  private async download(url: string): Promise<{ buf: Buffer; type: string }> {
    const res = await this.fetchImpl(url);
    if (!res.ok) throw new Error(`Descarga de archivo falló (${res.status})`);
    const type = (res.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
    return { buf: Buffer.from(await res.arrayBuffer()), type };
  }

  private static hash(buf: Buffer): string {
    return createHash('sha256').update(buf).digest('hex').slice(0, 16);
  }

  private async write(name: string, data: Buffer): Promise<void> {
    await mkdir(this.outDir, { recursive: true });
    const path = join(this.outDir, name);
    try {
      await access(path);
    } catch {
      await writeFile(path, data);
    }
  }

  /** Descarga una imagen y la guarda como WebP optimizada. */
  async image(url: string): Promise<StoredImage> {
    const { buf, type } = await this.download(url);
    const key = `img:${MediaStore.hash(buf)}`;
    if (!this.cache.has(key)) {
      this.cache.set(
        key,
        (async () => {
          if (type === 'image/svg+xml') {
            const name = `${MediaStore.hash(buf)}.svg`;
            await this.write(name, buf);
            const meta = await sharp(buf).metadata();
            return { src: this.prefix + name, width: meta.width ?? 300, height: meta.height ?? 150 };
          }
          const out = await sharp(buf, { animated: false })
            .rotate()
            .resize({ width: this.maxWidth, withoutEnlargement: true })
            .webp({ quality: 80 })
            .toBuffer({ resolveWithObject: true });
          const name = `${MediaStore.hash(buf)}.webp`;
          await this.write(name, out.data);
          return { src: this.prefix + name, width: out.info.width, height: out.info.height };
        })(),
      );
    }
    return this.cache.get(key) as Promise<StoredImage>;
  }

  /** Descarga un archivo y lo guarda con su extensión. */
  async file(url: string, fileName: string): Promise<StoredFile> {
    const { buf, type } = await this.download(url);
    const ext = EXT_BY_TYPE[type] ?? (extname(fileName).toLowerCase() || '.bin');
    const name = `${MediaStore.hash(buf)}${ext}`;
    await this.write(name, buf);
    return { src: this.prefix + name, size: buf.length };
  }
}

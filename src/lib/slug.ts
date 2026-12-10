/** Slugs legibles para URLs (research D13). */
export function slugify(input: string, fallback = 'item'): string {
  const slug = input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // tildes
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || fallback;
}

/** Garantiza slugs únicos dentro de un ámbito agregando sufijos -2, -3… */
export class SlugRegistry {
  private readonly used = new Map<string, number>();

  take(input: string, fallback?: string): string {
    const base = slugify(input, fallback);
    const n = this.used.get(base) ?? 0;
    this.used.set(base, n + 1);
    if (n === 0) return base;
    let candidate = `${base}-${n + 1}`;
    while (this.used.has(candidate)) candidate = `${candidate}-x`;
    this.used.set(candidate, 1);
    return candidate;
  }
}

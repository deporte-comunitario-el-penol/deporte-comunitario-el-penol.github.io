/**
 * Orquestador de datos en tiempo de build (research D1, D2, D10, D15).
 *   1. Carga .env (solo local; en CI el token llega como secreto).
 *   2. Lee el snapshot y el manifiesto anteriores publicados (si existen).
 *   3. Descubre la estructura en el sitio publicado; si falla, usa el manifiesto anterior.
 *   4. Consulta cada data source con la API oficial (una vez por base).
 *   5. Ensambla y valida cada torneo; aplica el respaldo por torneo.
 *   6. Escribe src/data/snapshot.json, public/data/{snapshot,manifest}.json y data-report.json.
 *   7. Sale con código ≠ 0 si no se obtuvo ningún torneo con datos.
 * El token NUNCA se imprime.
 */
import 'dotenv/config';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { PublicSiteClient, type RecordMap } from '../src/lib/notion/public-site';
import { buildSection, type ContentDeps } from '../src/lib/notion/content';
import { OfficialClient } from '../src/lib/notion/official';
import { MediaStore } from '../src/lib/notion/media';
import { discover, ROOT_PAGE_ID, SITE_URL, type Manifest } from '../src/lib/notion/discover';
import { buildTournament, BlockingError, normalizeId, type SourceData } from '../src/lib/domain/build-tournament';
import { applyFallback, readPrevious, type Outcome } from '../src/lib/domain/fallback';
import { SCHEMA_VERSION, SnapshotSchema, type ContentSection, type Issue, type Snapshot } from '../src/lib/domain/schema';
import { SlugRegistry, slugify } from '../src/lib/slug';
import { renderIssue, tournamentChanges, type DataReport } from '../src/lib/domain/report';

const ROOT = process.cwd();
const BASE_PATH = (process.env.BASE_PATH ?? '/').replace(/\/?$/, '/');

interface Overrides {
  /** id de colección descubierto → id de data source a usar */
  collections?: Record<string, string>;
}

/** URL pública de la carpeta data/ del sitio ya desplegado (para el respaldo). */
function previousDataUrl(): string | null {
  if (process.env.PREVIOUS_DATA_URL) return process.env.PREVIOUS_DATA_URL.replace(/\/?$/, '/');
  if (process.env.SITE) return `${process.env.SITE.replace(/\/$/, '')}${BASE_PATH}data/`;
  return null;
}

async function fetchJson(url: string): Promise<unknown | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function readOverrides(): Promise<Overrides> {
  try {
    return JSON.parse(await readFile(join(ROOT, 'notion.overrides.json'), 'utf8')) as Overrides;
  } catch {
    return {};
  }
}

async function writeJson(path: string, data: unknown) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(data, null, 2) + '\n');
}

/** Rutas /media/… referenciadas dentro de un valor JSON. */
function mediaPaths(value: unknown, out = new Set<string>()): Set<string> {
  if (typeof value === 'string' && value.startsWith('/media/')) out.add(value);
  else if (Array.isArray(value)) value.forEach((v) => mediaPaths(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => mediaPaths(v, out));
  return out;
}

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function main() {
  const now = new Date().toISOString();
  const issues: Issue[] = [];
  const overrides = await readOverrides();

  // 2. Snapshot y manifiesto anteriores
  const prevUrl = previousDataUrl();
  const previousRaw = prevUrl ? await fetchJson(`${prevUrl}snapshot.json`) : null;
  const previousManifest = prevUrl ? ((await fetchJson(`${prevUrl}manifest.json`)) as Manifest | null) : null;
  console.log(`Snapshot anterior: ${previousRaw ? 'sí' : 'no'} · manifiesto anterior: ${previousManifest ? 'sí' : 'no'}`);

  // 3. Descubrimiento
  let manifest: Manifest;
  const publicPages: RecordMap[] = [];
  try {
    const site = new PublicSiteClient({ siteUrl: SITE_URL });
    const result = await discover(site, ROOT_PAGE_ID);
    manifest = result.manifest;
    publicPages.push(result.home, ...result.pages.values());
    console.log(`Descubiertos ${manifest.tournaments.length} torneos en ${manifest.disciplines.length} disciplinas`);
  } catch (e) {
    if (!previousManifest) throw new Error(`Falló el descubrimiento y no hay manifiesto anterior: ${errorMessage(e)}`, { cause: e });
    manifest = previousManifest;
    issues.push({
      tournament: null,
      severity: 'error',
      message: `No se pudo leer la portada pública de Notion (${errorMessage(e)}); se usa la última estructura conocida`,
    });
  }

  // 4. Valores con la API oficial (una consulta por data source)
  const official = new OfficialClient();
  const resolveId = (id: string) => overrides.collections?.[id] ?? id;
  const collectionIds = [...new Set(manifest.tournaments.flatMap((t) => t.views.map((v) => resolveId(v.collectionId))))];
  const sources = new Map<string, SourceData>();
  for (const id of collectionIds) {
    try {
      const ds = await official.retrieveDataSource(id);
      const rows = await official.queryAll(id);
      sources.set(normalizeId(id), { id, properties: ds.properties, rows });
    } catch (e) {
      issues.push({ tournament: null, severity: 'warning', message: `No se pudo consultar la base ${id}: ${errorMessage(e)}` });
    }
  }
  console.log(`Consultadas ${sources.size}/${collectionIds.length} bases`);

  // 4b. Reglamentos (PDF): se descargan a public/media/ porque las URLs de Notion caducan.
  const media = new MediaStore({ outDir: join(ROOT, 'public', 'media') });
  const regulations = new Map<string, string>();
  for (const t of manifest.tournaments) {
    if (!t.regulation) continue;
    try {
      const fileUrl = await official.fileUrl(t.regulation.blockId);
      if (!fileUrl) throw new Error('el bloque no tiene archivo');
      regulations.set(t.id, (await media.file(fileUrl, t.regulation.name)).src);
    } catch (e) {
      issues.push({ tournament: t.name, severity: 'warning', message: `No se pudo descargar el reglamento: ${errorMessage(e)}` });
    }
  }
  console.log(`Reglamentos descargados: ${regulations.size}`);

  // 4c. Contenido libre (Noticias, Patrocina, secciones nuevas; información de cada torneo)
  const publicBlock = (id: string) => {
    const key = normalizeId(id);
    for (const rm of publicPages) for (const [k, b] of Object.entries(rm.block)) if (normalizeId(k) === key) return b;
    return undefined;
  };
  const decorated = (v: unknown) => (Array.isArray(v) ? v.map((x) => (Array.isArray(x) ? String(x[0] ?? '') : '')).join('').trim() : '');
  const contentDeps = (warnings: string[]): ContentDeps => ({
    children: (id) => official.listChildren(id),
    image: (u) => media.image(u),
    file: (u, name) => media.file(u, name),
    bookmarkMeta: (id) => {
      const props = publicBlock(id)?.properties as Record<string, unknown> | undefined;
      if (!props) return undefined;
      return { title: decorated(props.title) || null, description: decorated(props.description) || null };
    },
    warn: (m) => warnings.push(m),
  });
  const previousHome = readPrevious(previousRaw).snapshot?.home.sections ?? [];
  const reusedMedia = new Set<string>();
  const homeSlugs = new SlugRegistry();
  const homeSections: ContentSection[] = [];
  for (const s of manifest.homeSections) {
    const slug = homeSlugs.take(s.title, 'seccion');
    const warnings: string[] = [];
    try {
      const blocks = await Promise.all(s.blockIds.map((id) => official.retrieveBlock(id)));
      const section = await buildSection({ id: s.headerId, title: s.title, slug, blocks }, contentDeps(warnings));
      if (section) homeSections.push(section);
    } catch (e) {
      const prev = previousHome.find((p) => p.id === s.headerId);
      issues.push({
        tournament: null,
        severity: 'warning',
        message: `No se pudo leer la sección "${s.title}" (${errorMessage(e)})${prev ? '; se mantiene la versión anterior' : ''}`,
      });
      if (prev) {
        homeSections.push(prev);
        mediaPaths(prev, reusedMedia);
      }
    }
    for (const w of warnings) issues.push({ tournament: null, severity: 'warning', message: `${s.title}: ${w}` });
  }
  const infos = new Map<string, ContentSection>();
  for (const t of manifest.tournaments) {
    if (t.infoBlockIds.length === 0) continue;
    const warnings: string[] = [];
    try {
      const blocks = await Promise.all(t.infoBlockIds.map((id) => official.retrieveBlock(id)));
      const section = await buildSection({ id: `${t.id}-info`, title: 'Información', slug: 'informacion', blocks }, contentDeps(warnings));
      if (section) infos.set(t.id, section);
    } catch (e) {
      issues.push({ tournament: t.name, severity: 'warning', message: `No se pudo leer la información del torneo: ${errorMessage(e)}` });
    }
    for (const w of warnings) issues.push({ tournament: t.name, severity: 'warning', message: w });
  }
  console.log(`Secciones de portada: ${homeSections.map((s) => s.title).join(', ') || 'ninguna'}`);

  // 5. Ensamblado + respaldo
  const slugs = new SlugRegistry();
  const outcomes: Outcome[] = manifest.tournaments.map((descriptor) => {
    const slug = slugs.take(descriptor.name, 'torneo');
    const views = descriptor.views.map((v) => ({ ...v, collectionId: resolveId(v.collectionId) }));
    try {
      const { tournament, issues: tIssues } = buildTournament({
        descriptor: { ...descriptor, views },
        slug,
        sources,
        updatedAt: now,
        regulationUrl: regulations.get(descriptor.id) ?? null,
        info: infos.get(descriptor.id) ?? null,
      });
      return { kind: 'ok', tournament, issues: tIssues };
    } catch (e) {
      if (!(e instanceof BlockingError)) console.error(`Error inesperado en ${descriptor.name}:`, errorMessage(e));
      return {
        kind: 'failed',
        id: descriptor.id,
        name: descriptor.name,
        slug,
        discipline: descriptor.disciplineLabel,
        error: errorMessage(e),
      };
    }
  });
  const fallback = applyFallback(outcomes, previousRaw, now);
  issues.push(...fallback.issues);

  // Archivos de torneos `stale` y de secciones reutilizadas: se copian desde el sitio publicado.
  const previousSite = prevUrl ? prevUrl.replace(/data\/$/, '') : null;
  const toCopy = [
    ...fallback.tournaments.filter((x) => x.status === 'stale').map((t) => ({ name: t.name as string | null, paths: mediaPaths(t) })),
    { name: null, paths: reusedMedia },
  ];
  for (const t of toCopy) {
    for (const path of t.paths) {
      const res = previousSite ? await fetch(previousSite + path.slice(1)).catch(() => null) : null;
      if (res?.ok) {
        const out = join(ROOT, 'public', path);
        await mkdir(dirname(out), { recursive: true });
        await writeFile(out, Buffer.from(await res.arrayBuffer()));
      } else {
        issues.push({ tournament: t.name, severity: 'warning', message: `No se pudo recuperar ${path}` });
      }
    }
  }

  const bySourceId = new Map(fallback.tournaments.map((t) => [t.id, t]));
  const disciplineSlugs = new SlugRegistry();
  const disciplines = manifest.disciplines
    .map((d) => ({
      label: d.label,
      tournaments: d.tournamentIds.map((id) => bySourceId.get(id)?.slug).filter((s): s is string => !!s),
    }))
    .filter((d) => d.tournaments.length > 0)
    .map((d) => ({ slug: disciplineSlugs.take(d.label, slugify(d.label)), ...d }));

  const snapshot: Snapshot = SnapshotSchema.parse({
    meta: { schemaVersion: SCHEMA_VERSION, generatedAt: now, issues },
    home: { sections: homeSections },
    disciplines,
    tournaments: fallback.tournaments,
  });

  // 6. Salidas
  await writeJson(join(ROOT, 'src/data/snapshot.json'), snapshot);
  await writeJson(join(ROOT, 'public/data/snapshot.json'), snapshot);
  await writeJson(join(ROOT, 'public/data/manifest.json'), manifest);
  const previousSnapshot = readPrevious(previousRaw).snapshot;
  const changes = tournamentChanges(previousSnapshot, snapshot);
  if (changes?.added.length) console.log(`Torneos agregados: ${changes.added.join(', ')}`);
  if (changes?.removed.length) console.log(`Torneos quitados: ${changes.removed.join(', ')}`);
  const report: DataReport = {
    generatedAt: now,
    previousSnapshot: previousSnapshot !== null,
    changes,
    tournaments: snapshot.tournaments.map((t) => ({
      name: t.name,
      status: t.status,
      teams: t.teams.length,
      matches: t.matches.length,
      sections: t.sections,
    })),
    issues,
  };
  await writeJson(join(ROOT, 'data-report.json'), report);
  // Cuerpo del issue de avisos (lo usa el workflow); vacío = no hay problemas.
  const runUrl = process.env.GITHUB_RUN_ID
    ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
    : undefined;
  await writeFile(join(ROOT, 'data-report.md'), renderIssue(report, runUrl) ?? '');

  const withData = snapshot.tournaments.filter((t) => t.status !== 'empty').length;
  const errors = issues.filter((i) => i.severity === 'error').length;
  console.log(`Torneos: ${snapshot.tournaments.length} (con datos: ${withData}) · errores: ${errors} · avisos: ${issues.length - errors}`);

  // 7. Fallo total → no desplegar
  if (withData === 0) {
    console.error('No se obtuvo ningún torneo con datos; se aborta.');
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error('fetch-data falló:', errorMessage(e));
  process.exitCode = 1;
});

/**
 * Descubrimiento de estructura desde la portada pública (research D1, D4, D15).
 * Produce un manifiesto serializable: disciplinas → torneos → vistas (con filtros/orden),
 * reglamento, bloques de contenido libre. No contiene valores: esos vienen de la API oficial.
 */
import type { NotionBlock, RecordMap, PublicSiteClient } from './public-site';
import { parseViewFilters, parseViewSort, type ViewFilter, type ViewSort } from './filters';
import { classifyByNames, sectionFromKind, sectionFromViewTitle, type ViewSection } from './classify';
import { normalizeName } from './mapping';

export const ROOT_PAGE_ID = '7d61d80c-9ee8-4bd4-b7c3-c0026115501a';
export const SITE_URL = 'https://coconut-taste-bfe.notion.site';

export interface ViewDescriptor {
  blockId: string;
  viewId: string;
  title: string;
  section: ViewSection | null;
  collectionId: string;
  filters: ViewFilter[];
  sort: ViewSort[];
  groupLabel: string | null;
  /** Etapa del torneo ("Segunda Ronda", "Torneo A") según los títulos de la página (research D4). */
  stage: string | null;
  /** id de propiedad del sitio publicado → nombre */
  propertyNames: Record<string, string>;
}

export interface TournamentDescriptor {
  id: string;
  name: string;
  disciplineLabel: string;
  regulation: { blockId: string; name: string } | null;
  views: ViewDescriptor[];
  infoBlockIds: string[];
  warnings: string[];
}

export interface HomeSectionDescriptor {
  headerId: string;
  title: string;
  blockIds: string[];
}

export interface Manifest {
  generatedAt: string;
  disciplines: Array<{ label: string; tournamentIds: string[] }>;
  tournaments: TournamentDescriptor[];
  homeSections: HomeSectionDescriptor[];
}

const HEADINGS = new Set(['header', 'sub_header', 'sub_sub_header']);
const VIEW_TYPES = new Set(['collection_view', 'collection_view_page']);
const IGNORED_INFO = new Set(['divider', 'copy_indicator', 'page', 'alias', 'table_of_contents', 'breadcrumb']);

export function titleOf(b: NotionBlock | undefined): string {
  const t = b?.properties?.title as Array<[string, ...unknown[]]> | undefined;
  return t ? t.map((x) => x[0]).join('').trim() : '';
}

const isGroupHeading = (b: NotionBlock | undefined) =>
  !!b && HEADINGS.has(b.type) && /^grupo\b/.test(normalizeName(titleOf(b)));
const isEmptyText = (b: NotionBlock | undefined) => !!b && b.type === 'text' && titleOf(b) === '';
/** Bloques que pueden mediar entre el título de una etapa y sus vistas. */
const PASS_THROUGH = new Set(['divider', 'page', 'file', 'pdf']);

/**
 * Clasifica los títulos de la página: etapa (abre una sección con vistas), o estructural
 * (precede solo a archivos/reglamento). El resto es contenido libre.
 */
function classifyHeadings(top: NotionBlock[]): { stages: Set<string>; structural: Set<string> } {
  const stages = new Set<string>();
  const structural = new Set<string>();
  for (let i = 0; i < top.length; i++) {
    const h = top[i]!;
    if (!HEADINGS.has(h.type) || isGroupHeading(h)) continue;
    let j = i + 1;
    let sawFile = false;
    while (j < top.length) {
      const b = top[j]!;
      if (VIEW_TYPES.has(b.type)) break;
      if (isEmptyText(b) || isGroupHeading(b) || PASS_THROUGH.has(b.type)) {
        if (b.type === 'file' || b.type === 'pdf') sawFile = true;
        j++;
        continue;
      }
      break;
    }
    const nextIsView = j < top.length && VIEW_TYPES.has(top[j]!.type);
    const namesSection = sectionFromViewTitle(titleOf(h)) !== null;
    // Título que antecede vistas y no nombra una sección → etapa ("Segunda Ronda", "Torneo A").
    if (nextIsView && !namesSection) stages.add(h.id);
    // Título de una vista ("Tabla de posiciones") o del reglamento → estructural, no contenido.
    else if (nextIsView || sawFile || namesSection) structural.add(h.id);
  }
  return { stages, structural };
}

function pageIdOf(b: NotionBlock): string | null {
  if (b.type === 'page') return b.id;
  if (b.type === 'alias') {
    return (b.format as { alias_pointer?: { id?: string } } | undefined)?.alias_pointer?.id ?? null;
  }
  return null;
}

/** Bloques descendientes en orden (sin entrar en subpáginas). */
function walk(rm: RecordMap, id: string, out: NotionBlock[] = []): NotionBlock[] {
  for (const c of rm.block[id]?.content ?? []) {
    const child = rm.block[c];
    if (!child || child.alive === false) continue;
    out.push(child);
    if (child.type !== 'page') walk(rm, c, out);
  }
  return out;
}

export function discoverHome(
  rm: RecordMap,
  rootId: string,
): {
  disciplines: Array<{ label: string; tournaments: Array<{ id: string; name: string }> }>;
  sections: HomeSectionDescriptor[];
} {
  const root = rm.block[rootId];
  if (!root) throw new Error('No se encontró la portada en Notion');
  const children = (root.content ?? []).map((id) => rm.block[id]).filter((b): b is NotionBlock => !!b && b.alive !== false);

  // Disciplinas: callouts dentro de la primera column_list
  const disciplinesBlock = children.find((b) => b.type === 'column_list');
  const seen = new Set<string>();
  const disciplines: Array<{ label: string; tournaments: Array<{ id: string; name: string }> }> = [];
  for (const col of disciplinesBlock?.content ?? []) {
    for (const id of rm.block[col]?.content ?? []) {
      const callout = rm.block[id];
      if (callout?.type !== 'callout') continue;
      const tournaments: Array<{ id: string; name: string }> = [];
      for (const b of walk(rm, id)) {
        const pid = pageIdOf(b);
        if (!pid || seen.has(pid)) continue;
        // Un alias puede apuntar a una página que no viene en la portada: el nombre se
        // resuelve al cargar la página del torneo.
        const name = titleOf(b.type === 'page' ? b : rm.block[pid]) || titleOf(b);
        seen.add(pid);
        tournaments.push({ id: pid, name });
      }
      const label = titleOf(callout);
      if (label && tournaments.length > 0) disciplines.push({ label, tournaments });
    }
  }

  // Secciones de contenido libre: cada header de nivel 1 hasta el siguiente
  const sections: HomeSectionDescriptor[] = [];
  let current: HomeSectionDescriptor | null = null;
  for (const b of children) {
    if (b === disciplinesBlock) continue;
    if (b.type === 'header') {
      const title = titleOf(b);
      const excluded = normalizeName(title).startsWith('programacion de hoy');
      current = excluded ? null : { headerId: b.id, title, blockIds: [] };
      if (current) sections.push(current);
      continue;
    }
    if (current) current.blockIds.push(b.id);
  }
  return { disciplines, sections };
}

export function describeTournament(
  rm: RecordMap,
  pageId: string,
  name: string,
  disciplineLabel: string,
): { descriptor: TournamentDescriptor; missingViewIds: string[] } {
  const page = rm.block[pageId];
  const descriptor: TournamentDescriptor = {
    id: pageId,
    name,
    disciplineLabel,
    regulation: null,
    views: [],
    infoBlockIds: [],
    warnings: [],
  };
  const missingViewIds: string[] = [];
  if (!page) {
    descriptor.warnings.push('No se pudo cargar la página del torneo');
    return { descriptor, missingViewIds };
  }
  const top = (page.content ?? []).map((id) => rm.block[id]).filter((b): b is NotionBlock => !!b && b.alive !== false);

  const { stages, structural } = classifyHeadings(top);

  let lastHeading: NotionBlock | undefined;
  let stage: string | null = null;
  for (const b of top) {
    if (HEADINGS.has(b.type)) {
      lastHeading = b;
      if (stages.has(b.id)) stage = titleOf(b) || null;
      else if (!structural.has(b.id) && !isGroupHeading(b)) descriptor.infoBlockIds.push(b.id);
      continue;
    }
    if (VIEW_TYPES.has(b.type)) {
      const viewId = b.view_ids?.[0];
      const view = viewId ? rm.collection_view[viewId] : undefined;
      if (!viewId) continue;
      if (!view) {
        missingViewIds.push(viewId);
        continue;
      }
      const collectionId = b.collection_id ?? view.format?.collection_pointer?.id;
      if (!collectionId) {
        descriptor.warnings.push(`Vista "${titleOf(b)}" sin base de datos`);
        continue;
      }
      const schema = rm.collection[collectionId]?.schema ?? {};
      const propertyNames = Object.fromEntries(Object.entries(schema).map(([id, s]) => [id, s.name]));
      const { filters, warnings } = parseViewFilters(view);
      descriptor.warnings.push(...warnings.map((w) => `${titleOf(b) || 'Vista'}: ${w}`));
      const title = titleOf(b);
      const section = sectionFromViewTitle(title) ?? sectionFromKind(classifyByNames(Object.values(propertyNames)));

      let groupLabel: string | null = null;
      if (section === 'standings') {
        if (lastHeading && isGroupHeading(lastHeading)) {
          groupLabel = titleOf(lastHeading);
        } else {
          const gf = filters.find(
            (f) => normalizeName(propertyNames[f.property] ?? '') === 'grupo' && f.operator.startsWith('enum_') && !f.operator.includes('not'),
          );
          if (gf && typeof gf.value === 'string') groupLabel = `Grupo ${gf.value}`;
        }
      }
      descriptor.views.push({
        blockId: b.id,
        viewId,
        title,
        section,
        collectionId,
        filters,
        sort: parseViewSort(view),
        groupLabel,
        stage,
        propertyNames,
      });
      lastHeading = undefined;
      continue;
    }
    if (b.type === 'file' || b.type === 'pdf') {
      const fileName = titleOf(b) || 'Reglamento';
      if (!descriptor.regulation && /\.pdf$|reglamento/i.test(fileName)) {
        descriptor.regulation = { blockId: b.id, name: fileName };
        continue;
      }
    }
    if (IGNORED_INFO.has(b.type) || isEmptyText(b)) continue;
    descriptor.infoBlockIds.push(b.id);
  }
  return { descriptor, missingViewIds };
}

export interface DiscoveryResult {
  manifest: Manifest;
  home: RecordMap;
  pages: Map<string, RecordMap>;
}

/** Recorre la portada pública y todas las páginas de torneo. */
export async function discover(site: PublicSiteClient, rootId = ROOT_PAGE_ID): Promise<DiscoveryResult> {
  const home = await site.loadPage(rootId);
  const { disciplines, sections } = discoverHome(home, rootId);
  const pages = new Map<string, RecordMap>();
  const tournaments: TournamentDescriptor[] = [];
  for (const d of disciplines) {
    for (const t of d.tournaments) {
      const rm = await site.loadPage(t.id);
      const name = t.name || titleOf(rm.block[t.id]);
      if (!name) continue;
      let result = describeTournament(rm, t.id, name, d.label);
      if (result.missingViewIds.length > 0) {
        const extra = await site.getRecords(result.missingViewIds.map((id) => ({ table: 'collection_view' as const, id })));
        Object.assign(rm.collection_view, extra.collection_view);
        const missingCollections = Object.values(extra.collection_view)
          .map((v) => v.format?.collection_pointer?.id)
          .filter((id): id is string => !!id && !rm.collection[id]);
        if (missingCollections.length > 0) {
          const cols = await site.getRecords(missingCollections.map((id) => ({ table: 'collection' as const, id })));
          Object.assign(rm.collection, cols.collection);
        }
        result = describeTournament(rm, t.id, name, d.label);
        for (const id of result.missingViewIds) result.descriptor.warnings.push(`Vista ${id} no disponible`);
      }
      pages.set(t.id, rm);
      tournaments.push(result.descriptor);
    }
  }
  return {
    manifest: {
      generatedAt: new Date().toISOString(),
      disciplines: disciplines.map((d) => ({ label: d.label, tournamentIds: d.tournaments.map((t) => t.id) })),
      tournaments,
      homeSections: sections,
    },
    home,
    pages,
  };
}

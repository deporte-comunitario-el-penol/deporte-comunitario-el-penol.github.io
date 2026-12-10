/**
 * Graba fixtures reales y recortados de Notion para las pruebas (T008).
 * Uso: npx tsx scripts/record-fixtures.ts
 *
 * - Portada y 3 páginas de torneo (con grupos, sin filtro de grupo, base compartida) del sitio publicado.
 * - Filas de la API oficial de las bases de Torneo Veredal y de la base compartida F7001.
 * Se eliminan campos pesados o irrelevantes (usuarios, íconos, URLs públicas) y se limita el nº de filas.
 */
import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { Client } from '@notionhq/client';
import { PublicSiteClient } from '../src/lib/notion/public-site';

const OUT = 'tests/fixtures/notion';
const SITE = 'https://coconut-taste-bfe.notion.site';
const PAGES = {
  home: '7d61d80c-9ee8-4bd4-b7c3-c0026115501a',
  veredal: 'd6496e91-bc55-4939-934c-a68300b4a89c', // grupos A/B/C por filtro
  recreativo: 'acc5b8ae-5915-46da-9b29-1eaad1bd886e', // una tabla sin filtro de grupo
  gremios: '7a54cc91-4730-4b2b-8a43-026dfb41bd24', // base compartida, filtro por Torneo
};
const DATA_SOURCES: Record<string, { id: string; limit: number }> = {
  'veredal-equipos': { id: 'd1333289-5612-49af-9ae9-770bd0ed7136', limit: 100 },
  'veredal-programacion': { id: 'aeec0136-d07b-4ff1-bbc6-b49ccddf3b3b', limit: 20 },
  'veredal-jugadores': { id: '9c3ad85c-8d95-461d-9146-5413fb0c9c87', limit: 40 },
  'veredal-tarjetas': { id: '82c89949-e4e2-49ce-88c8-05a8d509f9c6', limit: 15 },
  'f7-equipos': { id: '7bd41f59-0000-0000-0000-000000000000', limit: 100 },
};

/** Elimina metadatos que no usa la capa de datos. */
function trimPage(p: Record<string, unknown>) {
  const { id, properties, created_time, last_edited_time } = p as {
    id: string;
    properties: Record<string, unknown>;
    created_time: string;
    last_edited_time: string;
  };
  return { object: 'page', id, created_time, last_edited_time, properties };
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const site = new PublicSiteClient({ siteUrl: SITE });
  const pageMaps: Record<string, Awaited<ReturnType<PublicSiteClient['loadPage']>>> = {};
  for (const [name, id] of Object.entries(PAGES)) {
    pageMaps[name] = await site.loadPage(id);
    await writeFile(`${OUT}/public-${name}.json`, JSON.stringify(pageMaps[name]));
  }

  // La base de equipos compartida (F7001) se resuelve desde la vista de Gremios.
  const g = pageMaps.gremios!;
  const standingsBlock = Object.values(g.block).find(
    (b) => b.parent_id === PAGES.gremios && JSON.stringify(b.properties ?? {}).includes('Tabla de posiciones'),
  );
  const view = g.collection_view[standingsBlock?.view_ids?.[0] ?? ''];
  const f7Teams = view?.format?.collection_pointer?.id;
  if (!f7Teams) throw new Error('No se encontró la base de equipos F7001');
  DATA_SOURCES['f7-equipos']!.id = f7Teams;

  const notion = new Client({ auth: process.env.NOTION_TOKEN });
  for (const [name, { id, limit }] of Object.entries(DATA_SOURCES)) {
    const ds = await notion.dataSources.retrieve({ data_source_id: id });
    const rows: unknown[] = [];
    let cursor: string | undefined;
    do {
      const res = await notion.dataSources.query({ data_source_id: id, page_size: 100, start_cursor: cursor });
      rows.push(...res.results.map((r) => trimPage(r as Record<string, unknown>)));
      cursor = res.has_more ? (res.next_cursor ?? undefined) : undefined;
    } while (cursor && rows.length < limit);
    const { properties, title } = ds as { properties: unknown; title: unknown };
    await writeFile(
      `${OUT}/official-${name}.json`,
      JSON.stringify({ dataSource: { id, title, properties }, rows: rows.slice(0, limit) }),
    );
    console.log(`✓ ${name}: ${Math.min(rows.length, limit)} filas`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

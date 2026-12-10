/**
 * Spike (T007): verifica los supuestos de research.md con datos reales.
 *  1. El endpoint del sitio publicado responde a Node con el User-Agent del proyecto.
 *  2. Recorre la portada pública → disciplinas → torneos → colecciones de sus vistas.
 *  3. Consulta cada colección con la API oficial (como data source) e imprime su esquema.
 *  4. Inventaría los tipos de bloque de la portada y de cada torneo.
 * Guarda las respuestas crudas en .spike/ (ignorado por git) para construir fixtures.
 *
 * Uso: npm run spike
 */
import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { Client, APIResponseError } from '@notionhq/client';
import { PublicSiteClient, PublicSiteError, type RecordMap } from '../src/lib/notion/public-site';

const SITE = 'https://coconut-taste-bfe.notion.site';
const ROOT_ID = '7d61d80c-9ee8-4bd4-b7c3-c0026115501a';
const OUT = '.spike';

const titleOf = (b: { properties?: Record<string, unknown> } | undefined): string => {
  const t = b?.properties?.title as Array<[string]> | undefined;
  return t ? t.map((x) => x[0]).join('').trim() : '';
};

async function save(name: string, data: unknown) {
  await writeFile(`${OUT}/${name}.json`, JSON.stringify(data, null, 1));
}

function count<T extends string>(items: T[]): Record<string, number> {
  return items.reduce<Record<string, number>>((acc, x) => ((acc[x] = (acc[x] ?? 0) + 1), acc), {});
}

/** Bloques descendientes (vía content) a partir de un id, sin entrar en subpáginas. */
function descendants(rm: RecordMap, id: string, depth = 0, out: string[] = []): string[] {
  const b = rm.block[id];
  if (!b) return out;
  for (const c of b.content ?? []) {
    const child = rm.block[c];
    if (!child) continue;
    out.push(c);
    if (child.type !== 'page') descendants(rm, c, depth + 1, out);
  }
  return out;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const site = new PublicSiteClient({ siteUrl: SITE, retries: 1 });

  // 1. ¿Responde el endpoint público?
  let home: RecordMap;
  try {
    home = await site.loadPage(ROOT_ID);
    console.log(`✅ Endpoint público respondió (${Object.keys(home.block).length} bloques en portada)`);
  } catch (err) {
    const status = err instanceof PublicSiteError ? err.status : undefined;
    console.error(`❌ Endpoint público falló (status ${status ?? '?'}): ${String(err)}`);
    console.error('   → Activar el plan B de research D1.');
    process.exitCode = 2;
    return;
  }
  await save('home', home);

  const root = home.block[ROOT_ID];
  if (!root) throw new Error('No se encontró el bloque raíz');
  const rootChildren = (root.content ?? []).map((id) => home.block[id]).filter(Boolean);
  console.log('\nPortada, bloques de primer nivel:', rootChildren.map((b) => b!.type).join(', '));
  console.log('Tipos de bloque en la portada:', count(descendants(home, ROOT_ID).map((id) => home.block[id]!.type)));

  // 2. Disciplinas → torneos (callouts de la primera column_list)
  const firstColumns = rootChildren.find((b) => b!.type === 'column_list');
  const disciplines: Array<{ label: string; tournaments: Array<{ id: string; name: string }> }> = [];
  for (const colId of firstColumns?.content ?? []) {
    for (const id of home.block[colId]?.content ?? []) {
      const b = home.block[id];
      if (b?.type !== 'callout') continue;
      const pages = descendants(home, id)
        .map((cid) => home.block[cid]!)
        .filter((cb) => cb.type === 'page' || cb.type === 'alias');
      disciplines.push({
        label: titleOf(b),
        tournaments: pages.map((p) => ({
          id: p.type === 'alias' ? String((p.format as { alias_pointer?: { id: string } })?.alias_pointer?.id) : p.id,
          name: titleOf(p),
        })),
      });
    }
  }
  console.log('\nDisciplinas y torneos:');
  for (const d of disciplines) console.log(`  ${d.label}: ${d.tournaments.map((t) => t.name).join(' | ')}`);

  // 3. Por torneo: colecciones de sus vistas + esquema oficial
  const token = process.env.NOTION_TOKEN;
  if (!token) throw new Error('Falta NOTION_TOKEN en .env');
  const notion = new Client({ auth: token });
  const schemaInventory: Record<string, Set<string>> = {};

  for (const d of disciplines) {
    for (const t of d.tournaments) {
      const rm = await site.loadPage(t.id);
      await save(`tournament-${t.id}`, rm);
      const blocks = descendants(rm, t.id).map((id) => rm.block[id]!);
      console.log(`\n## ${d.label} › ${t.name}`);
      console.log('   bloques:', count(blocks.map((b) => b.type)));

      // Vistas: colección por collection_id o por collection_pointer de la vista
      const viewBlocks = blocks.filter((b) => b.type === 'collection_view' || b.type === 'collection_view_page');
      const missingViews = viewBlocks.flatMap((b) => (b.view_ids ?? []).filter((v) => !rm.collection_view[v]));
      if (missingViews.length) {
        const extra = await site.getRecords(missingViews.map((id) => ({ table: 'collection_view' as const, id })));
        Object.assign(rm.collection_view, extra.collection_view);
      }
      const collections = new Map<string, string>();
      for (const vb of viewBlocks) {
        const view = rm.collection_view[vb.view_ids?.[0] ?? ''];
        const cid = vb.collection_id ?? view?.format?.collection_pointer?.id;
        if (cid) collections.set(cid, titleOf(vb) || '(sin título)');
        if (titleOf(vb).toLowerCase().includes('posiciones') && view?.query2?.sort) {
          console.log('   orden de vista posiciones:', JSON.stringify(view.query2.sort));
        }
      }
      for (const [cid, label] of collections) {
        try {
          const ds = await notion.dataSources.retrieve({ data_source_id: cid });
          const props = Object.entries((ds as { properties: Record<string, { type: string }> }).properties)
            .filter(([n]) => !n.startsWith('Related'))
            .map(([n, p]) => `${n}:${p.type}`)
            .sort();
          const title = (ds as { title?: Array<{ plain_text: string }> }).title?.map((x) => x.plain_text).join('') ?? '';
          console.log(`   - [${label}] ${title}`);
          console.log(`       ${props.join(', ')}`);
          for (const p of props) (schemaInventory[p] ??= new Set()).add(t.name);
          if (props.some((p) => p.startsWith('Es arquero'))) {
            const q = await notion.dataSources.query({ data_source_id: cid, page_size: 3 });
            await save(`players-${cid}`, q);
            const sample = q.results.map((r) => {
              const pr = (r as { properties: Record<string, { type: string; [k: string]: unknown }> }).properties;
              return JSON.stringify(pr['Goles']);
            });
            console.log('       muestra Goles:', sample.join(' | ').slice(0, 300));
          }
        } catch (err) {
          const code = err instanceof APIResponseError ? err.code : String(err);
          console.log(`   - [${label}] ${cid} → ❌ ${code}`);
        }
      }
    }
  }
  await save('schema-inventory', Object.fromEntries(Object.entries(schemaInventory).map(([k, v]) => [k, [...v]])));
  console.log('\nInventario de propiedades guardado en .spike/schema-inventory.json');
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

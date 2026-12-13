import { describe, expect, it } from 'vitest';
import { discoverHome, describeTournament, ROOT_PAGE_ID } from '@/lib/notion/discover';
import type { RecordMap } from '@/lib/notion/public-site';
import homeFx from '../fixtures/notion/public-home.json';
import veredalFx from '../fixtures/notion/public-veredal.json';
import recreativoFx from '../fixtures/notion/public-recreativo.json';
import gremiosFx from '../fixtures/notion/public-gremios.json';

const clone = <T>(x: T): T => structuredClone(x);
const home = () => clone(homeFx) as unknown as RecordMap;
const VEREDAL = 'd6496e91-bc55-4939-934c-a68300b4a89c';
const RECREATIVO = 'acc5b8ae-5915-46da-9b29-1eaad1bd886e';
const GREMIOS = '7a54cc91-4730-4b2b-8a43-026dfb41bd24';

describe('discoverHome (portada real)', () => {
  it('encuentra 4 disciplinas y 11 torneos en orden', () => {
    const { disciplines } = discoverHome(home(), ROOT_PAGE_ID);
    expect(disciplines.map((d) => d.label)).toEqual(['Fútbol', 'Fútbol 8', 'Fútbol de salón', 'Fútbol 7']);
    expect(disciplines.flatMap((d) => d.tournaments).length).toBe(11);
    expect(disciplines[0]!.tournaments[0]).toEqual({ id: VEREDAL, name: 'Torneo Veredal' });
  });

  it('secciones de contenido libre: Noticias y Patrocina, sin "Programación de hoy"', () => {
    const { sections } = discoverHome(home(), ROOT_PAGE_ID);
    expect(sections.map((s) => s.title)).toEqual(['Noticias 📰', 'Patrocina']);
    expect(sections[0]!.blockIds.length).toBeGreaterThan(0);
  });

  it('altas y bajas: un torneo quitado de la portada desaparece', () => {
    const rm = home();
    const callout = rm.block[rm.block[VEREDAL]!.parent_id!]!;
    // quitar el bloque del torneo Veredal del callout de Fútbol
    const removeFrom = (id: string): boolean => {
      const b = rm.block[id]!;
      const idx = (b.content ?? []).indexOf(VEREDAL);
      if (idx >= 0) {
        b.content!.splice(idx, 1);
        return true;
      }
      return (b.content ?? []).some(removeFrom);
    };
    expect(removeFrom(callout.id)).toBe(true);
    const ids = discoverHome(rm, ROOT_PAGE_ID).disciplines.flatMap((d) => d.tournaments.map((t) => t.id));
    expect(ids).not.toContain(VEREDAL);
    expect(ids.length).toBe(10);
  });

  it('una disciplina sin torneos no se publica y una nueva aparece', () => {
    const rm = home();
    const callouts = Object.values(rm.block).filter((b) => b.type === 'callout' && b.parent_id && rm.block[b.parent_id]?.type === 'column');
    const f8 = callouts.find((b) => JSON.stringify(b.properties).includes('Fútbol 8'))!;
    f8.content = [];
    f8.properties = { title: [['Voleibol']] };
    const { disciplines } = discoverHome(rm, ROOT_PAGE_ID);
    expect(disciplines.map((d) => d.label)).not.toContain('Fútbol 8');
    expect(disciplines.map((d) => d.label)).not.toContain('Voleibol'); // sin torneos
  });

  it('una sección nueva en la portada aparece', () => {
    const rm = home();
    const root = rm.block[ROOT_PAGE_ID]!;
    rm.block['h-new'] = { id: 'h-new', type: 'header', properties: { title: [['Inscripciones']] }, parent_id: ROOT_PAGE_ID };
    rm.block['t-new'] = { id: 't-new', type: 'text', properties: { title: [['Abiertas hasta el viernes']] }, parent_id: ROOT_PAGE_ID };
    root.content = [...root.content!, 'h-new', 't-new'];
    const { sections } = discoverHome(rm, ROOT_PAGE_ID);
    expect(sections.at(-1)).toEqual({ headerId: 'h-new', title: 'Inscripciones', blockIds: ['t-new'] });
  });
});

describe('describeTournament (páginas reales)', () => {
  it('Veredal: 3 tablas con grupo por encabezado, filtros y orden, y reglamento', () => {
    const { descriptor, missingViewIds } = describeTournament(clone(veredalFx) as unknown as RecordMap, VEREDAL, 'Torneo Veredal', 'Fútbol');
    expect(missingViewIds).toEqual([]);
    const standings = descriptor.views.filter((v) => v.section === 'standings');
    expect(standings.map((v) => v.groupLabel)).toEqual(['Grupo A', 'Grupo B', 'Grupo C']);
    expect(standings[0]!.filters).toEqual([expect.objectContaining({ operator: 'enum_contains', value: 'A' })]);
    expect(standings[0]!.sort[0]).toEqual({ property: 'vugL', direction: 'descending' });
    expect(descriptor.views.map((v) => v.section).sort()).toEqual(
      ['cards', 'goalkeepers', 'schedule', 'scorers', 'standings', 'standings', 'standings'].sort(),
    );
    expect(descriptor.regulation?.name).toMatch(/REGLAMENTO/);
    // los encabezados "Grupo X", el archivo y el separador no son contenido libre
    expect(descriptor.infoBlockIds).toEqual([]);
  });

  it('Recreativo: una sola tabla sin grupo; encabezados de grupo sueltos no son contenido', () => {
    const { descriptor } = describeTournament(clone(recreativoFx) as unknown as RecordMap, RECREATIVO, 'Torneo Recreativo Senior Master', 'Fútbol');
    const standings = descriptor.views.filter((v) => v.section === 'standings');
    expect(standings.length).toBe(1);
    expect(standings[0]!.groupLabel).toBeNull();
    expect(descriptor.infoBlockIds).toEqual([]);
  });

  it('Gremios: base compartida, filtro por Torneo en posiciones', () => {
    const { descriptor } = describeTournament(clone(gremiosFx) as unknown as RecordMap, GREMIOS, 'Torneo Gremios', 'Fútbol 7');
    const standings = descriptor.views.find((v) => v.section === 'standings')!;
    expect(standings.filters).toEqual([expect.objectContaining({ operator: 'enum_is', value: 'Gremio' })]);
    expect(standings.groupLabel).toBeNull();
  });

  it('un grupo agregado en Notion aparece como otra tabla', () => {
    const rm = clone(veredalFx) as unknown as RecordMap;
    const page = rm.block[VEREDAL]!;
    const lastStandings = [...page.content!].reverse().find((id) => rm.block[id]?.type === 'collection_view_page')!;
    rm.block['h-d'] = { id: 'h-d', type: 'sub_sub_header', properties: { title: [['Grupo D']] }, parent_id: VEREDAL };
    rm.block['v-d'] = { ...rm.block[lastStandings]!, id: 'v-d' };
    page.content = [...page.content!, 'h-d', 'v-d'];
    const { descriptor } = describeTournament(rm, VEREDAL, 'Torneo Veredal', 'Fútbol');
    expect(descriptor.views.filter((v) => v.section === 'standings').map((v) => v.groupLabel)).toEqual([
      'Grupo A', 'Grupo B', 'Grupo C', 'Grupo D',
    ]);
  });

  it('contenido propio del torneo se reporta como información', () => {
    const rm = clone(gremiosFx) as unknown as RecordMap;
    const page = rm.block[GREMIOS]!;
    rm.block['aviso'] = { id: 'aviso', type: 'callout', properties: { title: [['Final el domingo']] }, parent_id: GREMIOS };
    page.content = ['aviso', ...page.content!];
    expect(describeTournament(rm, GREMIOS, 'Torneo Gremios', 'Fútbol 7').descriptor.infoBlockIds).toEqual(['aviso']);
  });

  it('reporta vistas cuyo registro no vino en la página', () => {
    const rm = clone(gremiosFx) as unknown as RecordMap;
    rm.collection_view = {};
    const { missingViewIds } = describeTournament(rm, GREMIOS, 'Torneo Gremios', 'Fútbol 7');
    expect(missingViewIds.length).toBeGreaterThan(0);
  });
});

describe('etapas del torneo', () => {
  const heading = (id: string, type: string, title: string) => ({ id, type, properties: { title: [[title]] }, parent_id: VEREDAL });

  it('"Segunda Ronda" antes de los grupos: etapa de todas las tablas, no es contenido libre', () => {
    const rm = clone(veredalFx) as unknown as RecordMap;
    const page = rm.block[VEREDAL]!;
    rm.block['etapa'] = heading('etapa', 'sub_sub_header', 'Segunda Ronda');
    const firstGroup = page.content!.findIndex((id) => rm.block[id]?.type === 'sub_sub_header');
    page.content!.splice(firstGroup, 0, 'etapa');
    const { descriptor } = describeTournament(rm, VEREDAL, 'Torneo Veredal', 'Fútbol');
    const standings = descriptor.views.filter((v) => v.section === 'standings');
    expect(standings.map((v) => [v.stage, v.groupLabel])).toEqual([
      ['Segunda Ronda', 'Grupo A'],
      ['Segunda Ronda', 'Grupo B'],
      ['Segunda Ronda', 'Grupo C'],
    ]);
    expect(descriptor.infoBlockIds).toEqual([]);
  });

  it('"Torneo A" / "Torneo B" dividen la página; un título del reglamento es estructural', () => {
    const rm = clone(veredalFx) as unknown as RecordMap;
    const page = rm.block[VEREDAL]!;
    rm.block['reg'] = heading('reg', 'header', 'Reglamento');
    rm.block['ta'] = heading('ta', 'header', 'Torneo A');
    rm.block['tb'] = heading('tb', 'header', 'Torneo B');
    const content = page.content!;
    const views = content.filter((id) => rm.block[id]?.type === 'collection_view_page');
    const file = content.find((id) => rm.block[id]?.type === 'file')!;
    // Reglamento, archivo, Torneo A (2 primeras vistas), Torneo B (el resto)
    page.content = ['reg', file, 'ta', ...views.slice(0, 2), 'tb', ...views.slice(2)];
    const { descriptor } = describeTournament(rm, VEREDAL, 'Torneo Veredal', 'Fútbol');
    expect(descriptor.views.map((v) => v.stage)).toEqual(['Torneo A', 'Torneo A', ...views.slice(2).map(() => 'Torneo B')]);
    expect(descriptor.infoBlockIds).toEqual([]);
    expect(descriptor.regulation).not.toBeNull();
  });

  it('un título que nombra una sección no es etapa; sin títulos la etapa es null', () => {
    const rm = clone(gremiosFx) as unknown as RecordMap;
    const page = rm.block[GREMIOS]!;
    rm.block['tp'] = { ...heading('tp', 'header', 'Tabla de posiciones'), parent_id: GREMIOS };
    const idx = page.content!.findIndex((id) => rm.block[id]?.type === 'collection_view_page');
    page.content!.splice(idx, 0, 'tp');
    const { descriptor } = describeTournament(rm, GREMIOS, 'Torneo Gremios', 'Fútbol 7');
    expect(descriptor.views.every((v) => v.stage === null)).toBe(true);
    expect(descriptor.infoBlockIds).toEqual([]);
  });
});

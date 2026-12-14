import { describe, expect, it } from 'vitest';
import {
  normalizeName,
  findProp,
  propById,
  asText,
  asNumber,
  asBoolean,
  asStrings,
  asRelationIds,
  asKickoff,
  ALIASES,
} from '@/lib/notion/mapping';
import type { OfficialRow } from '@/lib/notion/official';
import equipos from '../fixtures/notion/official-veredal-equipos.json';
import programacion from '../fixtures/notion/official-veredal-programacion.json';
import jugadores from '../fixtures/notion/official-veredal-jugadores.json';
import tarjetas from '../fixtures/notion/official-veredal-tarjetas.json';

const rows = (f: { rows: unknown[] }) => f.rows as OfficialRow[];

describe('normalizeName', () => {
  it('ignora mayúsculas, tildes, emojis y espacios', () => {
    expect(normalizeName('  Goles en contra ')).toBe('goles en contra');
    expect(normalizeName('Es Portera')).toBe('es portera');
    expect(normalizeName('Programación y Resultados ✍🏼')).toBe('programacion y resultados');
    expect(normalizeName('Número de amarillas')).toBe('numero de amarillas');
  });
});

describe('findProp / propById', () => {
  const team = rows(equipos)[0]!;
  it('encuentra por alias normalizado', () => {
    expect(findProp(team.properties, ['pts'])?.type).toBe('formula');
    expect(findProp(team.properties, ['no existe'])).toBeUndefined();
  });
  it('encuentra por id de propiedad del sitio publicado (decodificado)', () => {
    // "vugL" es el id de PTS en el esquema del sitio publicado
    expect(propById(team.properties, 'vugL')?.type).toBe('formula');
  });
  it('variantes de arquero', () => {
    const variants = ['Es arquero', 'Es arquera', 'Es portero', 'Es Portera'];
    for (const v of variants) {
      expect(findProp({ [v]: { id: 'x', type: 'checkbox', checkbox: true } }, ALIASES.isGoalkeeper)).toBeDefined();
    }
  });
});

describe('extracción de valores con datos reales', () => {
  it('equipos: título, fórmulas numéricas y grupo multi_select', () => {
    const t = rows(equipos)[0]!.properties;
    expect(asText(findProp(t, ALIASES.teamName))).toMatch(/\S/);
    expect(typeof asNumber(findProp(t, ['PTS']))).toBe('number');
    expect(asStrings(findProp(t, ['Grupo'])).length).toBeGreaterThan(0);
  });

  it('jugadores: rollup numérico de goles y checkbox de arquero', () => {
    const p = rows(jugadores)[0]!.properties;
    expect(typeof asNumber(findProp(p, ALIASES.goals))).toBe('number');
    expect(typeof asBoolean(findProp(p, ALIASES.isGoalkeeper))).toBe('boolean');
    expect(asRelationIds(findProp(p, ALIASES.playerTeam)).length).toBeLessThanOrEqual(1);
  });

  it('programación: relaciones, goles y fecha en hora de Bogotá', () => {
    const m = rows(programacion).find((r) => asKickoff(findProp(r.properties, ALIASES.kickoff)))!.properties;
    const k = asKickoff(findProp(m, ALIASES.kickoff))!;
    expect(k.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(k.time === null || /^\d{2}:\d{2}$/.test(k.time)).toBe(true);
    expect(asRelationIds(findProp(m, ALIASES.homeTeam)).length).toBe(1);
  });

  it('tarjetas: select de tipo y nunca expone Pagada', () => {
    const c = rows(tarjetas)[0]!.properties;
    expect(asStrings(findProp(c, ALIASES.cardType))[0]).toMatch(/amarilla|azul|roja/i);
    expect(Object.values(ALIASES).flat().map(normalizeName)).not.toContain('pagada');
    expect(ALIASES.cardNote.map(normalizeName)).toContain('nota'); // la Nota sí es pública (sanciones)
  });
});

describe('valores sintéticos', () => {
  it('fecha sin hora y fecha con zona', () => {
    expect(asKickoff({ id: 'd', type: 'date', date: { start: '2026-12-06', end: null } })).toEqual({
      date: '2026-12-06',
      time: null,
    });
    expect(
      asKickoff({ id: 'd', type: 'date', date: { start: '2026-12-07T02:00:00.000+00:00', end: null } }),
    ).toEqual({ date: '2026-12-06', time: '21:00' });
    expect(asKickoff({ id: 'd', type: 'date', date: null })).toBeNull();
    expect(asKickoff(undefined)).toBeNull();
  });

  it('número desde number, formula y rollup; null si no es numérico', () => {
    expect(asNumber({ id: 'n', type: 'number', number: 3 })).toBe(3);
    expect(asNumber({ id: 'f', type: 'formula', formula: { type: 'number', number: 7 } })).toBe(7);
    expect(asNumber({ id: 'r', type: 'rollup', rollup: { type: 'number', number: 2 } })).toBe(2);
    expect(asNumber({ id: 'f', type: 'formula', formula: { type: 'string', string: 'x' } })).toBeNull();
    expect(asNumber(undefined)).toBeNull();
  });

  it('strings desde select, multi_select y rollup de selects', () => {
    expect(asStrings({ id: 's', type: 'select', select: { name: 'A' } })).toEqual(['A']);
    expect(asStrings({ id: 's', type: 'select', select: null })).toEqual([]);
    expect(asStrings({ id: 'm', type: 'multi_select', multi_select: [{ name: 'A' }, { name: 'B' }] })).toEqual([
      'A',
      'B',
    ]);
    expect(
      asStrings({
        id: 'r',
        type: 'rollup',
        rollup: { type: 'array', array: [{ type: 'select', select: { name: 'Libre' } }] },
      }),
    ).toEqual(['Libre']);
  });

  it('booleano desde checkbox y fórmula booleana', () => {
    expect(asBoolean({ id: 'c', type: 'checkbox', checkbox: true })).toBe(true);
    expect(asBoolean({ id: 'f', type: 'formula', formula: { type: 'boolean', boolean: false } })).toBe(false);
    expect(asBoolean(undefined)).toBe(false);
  });
});

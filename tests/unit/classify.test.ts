import { describe, expect, it } from 'vitest';
import { classifyByNames, sectionFromViewTitle } from '@/lib/notion/classify';
import equipos from '../fixtures/notion/official-veredal-equipos.json';
import programacion from '../fixtures/notion/official-veredal-programacion.json';
import jugadores from '../fixtures/notion/official-veredal-jugadores.json';
import tarjetas from '../fixtures/notion/official-veredal-tarjetas.json';

const names = (f: { dataSource: { properties: Record<string, unknown> } }) => Object.keys(f.dataSource.properties);

describe('classifyByNames (datos reales)', () => {
  it('reconoce los 4 tipos de base', () => {
    expect(classifyByNames(names(equipos))).toBe('teams');
    expect(classifyByNames(names(programacion))).toBe('matches');
    expect(classifyByNames(names(jugadores))).toBe('players');
    expect(classifyByNames(names(tarjetas))).toBe('cards');
  });

  it('variantes de arquero y base de eventos de gol', () => {
    expect(classifyByNames(['Nombre', 'Es Portera', 'Goles'])).toBe('players');
    expect(classifyByNames(['ID', 'Goles', 'Nombre', 'Partido', 'Equipo'])).toBe('goal-events');
    expect(classifyByNames(['Algo'])).toBe('unknown');
  });
});

describe('sectionFromViewTitle', () => {
  it('identifica la sección por el título de la vista', () => {
    expect(sectionFromViewTitle('Tabla de posiciones ')).toBe('standings');
    expect(sectionFromViewTitle('Programación y Resultados')).toBe('schedule');
    expect(sectionFromViewTitle('Goleadoras')).toBe('scorers');
    expect(sectionFromViewTitle('Valla menos invicta')).toBe('goalkeepers');
    expect(sectionFromViewTitle('Tarjetas')).toBe('cards');
    expect(sectionFromViewTitle('')).toBeNull();
  });
});

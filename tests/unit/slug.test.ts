import { describe, expect, it } from 'vitest';
import { slugify, SlugRegistry } from '@/lib/slug';

describe('slugify', () => {
  it('quita tildes, eñes y mayúsculas', () => {
    expect(slugify('Torneo Vereda La Meseta')).toBe('torneo-vereda-la-meseta');
    expect(slugify('Fútbol de salón')).toBe('futbol-de-salon');
    expect(slugify('El Peñol')).toBe('el-penol');
  });

  it('quita emojis y signos, y colapsa espacios', () => {
    expect(slugify('Noticias 📰')).toBe('noticias');
    expect(slugify('  Torneo   Gremios  ')).toBe('torneo-gremios');
    expect(slugify('Programación y resultados ✍🏼')).toBe('programacion-y-resultados');
  });

  it('devuelve un valor por defecto si queda vacío', () => {
    expect(slugify('📰✍🏼')).toBe('item');
    expect(slugify('', 'equipo')).toBe('equipo');
  });
});

describe('SlugRegistry', () => {
  it('agrega sufijos en colisiones', () => {
    const reg = new SlugRegistry();
    expect(reg.take('Torneo Femenino')).toBe('torneo-femenino');
    expect(reg.take('Torneo  Femenino ')).toBe('torneo-femenino-2');
    expect(reg.take('torneo femenino')).toBe('torneo-femenino-3');
  });
});

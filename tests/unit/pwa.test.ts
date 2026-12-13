import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { offlineMessage } from '@/scripts/offline';
import { detectPlatform } from '@/scripts/install';

describe('PWA', () => {
  it('aviso sin conexión con la fecha de los datos', () => {
    expect(offlineMessage('2026-12-13T19:30:00Z')).toBe('Sin conexión · datos del 13 dic 2026, 2:30 p. m.');
    expect(offlineMessage(null)).toBe('Sin conexión');
  });

  it('detecta el sistema para ordenar las instrucciones', () => {
    expect(detectPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe('ios');
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 15; Pixel 8)')).toBe('android');
    expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('other');
  });

  it('el manifest usa el base path y tiene íconos normal y maskable', () => {
    const m = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
    // Relativos al manifest: funcionan con cualquier base path
    expect(m.start_url).toBe('./');
    expect(m.scope).toBe('./');
    expect(m.lang).toBe('es-CO');
    expect(m.icons.map((i: { purpose: string }) => i.purpose)).toEqual(['any', 'any', 'maskable']);
  });
});

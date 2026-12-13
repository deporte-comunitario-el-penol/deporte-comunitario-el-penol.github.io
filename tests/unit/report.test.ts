import { describe, expect, it } from 'vitest';
import { renderIssue, tournamentChanges, type DataReport } from '@/lib/domain/report';
import { SnapshotSchema, type Snapshot } from '@/lib/domain/schema';
import sample from '../fixtures/snapshot.sample.json';

const snap = SnapshotSchema.parse(sample);
const base: DataReport = {
  generatedAt: '2026-12-13T12:00:00Z',
  previousSnapshot: true,
  tournaments: [],
  changes: null,
  issues: [],
};

describe('reporte de datos', () => {
  it('altas y bajas frente al snapshot anterior (por id, sin guiones)', () => {
    const [first, ...rest] = snap.tournaments;
    const previous: Snapshot = { ...snap, tournaments: rest };
    const current: Snapshot = {
      ...snap,
      tournaments: [{ ...first!, id: first!.id.replace(/-/g, '') }, ...rest.slice(1)],
    };
    expect(tournamentChanges(previous, current)).toEqual({
      added: [first!.name],
      removed: [rest[0]!.name],
    });
    expect(tournamentChanges(null, current)).toBeNull();
  });

  it('sin problemas no hay issue (se cierra), aunque haya altas', () => {
    expect(renderIssue({ ...base, changes: { added: ['Nuevo'], removed: [] } })).toBeNull();
  });

  it('agrupa por torneo, cuenta errores y avisos e incluye altas/bajas y la ejecución', () => {
    const body = renderIssue(
      {
        ...base,
        changes: { added: ['Torneo Nuevo'], removed: ['Torneo Viejo'] },
        issues: [
          { tournament: 'Torneo Veredal', severity: 'error', message: 'Falta la propiedad "PTS"' },
          {
            tournament: null,
            severity: 'warning',
            message: 'Noticias: Bloque "table" no soportado; se omite',
          },
        ],
      },
      'https://github.com/o/r/actions/runs/1',
    )!;
    expect(body).toContain('**1 error · 1 aviso**');
    expect(body).toMatch(/### Torneo Veredal\n\n- ❌ \*\*Error\*\*: Falta la propiedad "PTS"/);
    expect(body).toContain('### General');
    expect(body).toContain('Bloque "table" no soportado');
    expect(body).toContain('➕ Agregado: Torneo Nuevo');
    expect(body).toContain('➖ Quitado: Torneo Viejo');
    expect(body).toContain('actions/runs/1');
  });
});

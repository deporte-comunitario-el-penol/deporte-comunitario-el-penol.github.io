/**
 * Tarjetas (US4; data-model.md `Card`). Se muestra la `Nota` (p. ej. fechas de sanción);
 * `Pagada` NUNCA se lee (FR-023).
 * En bases compartidas solo entran tarjetas de equipos, jugadores o partidos del torneo.
 */
import type { OfficialRow } from '../notion/official';
import { matchesFilters } from '../notion/filters';
import { ALIASES, asRelationIds, asStrings, findProp, normalizeName } from '../notion/mapping';
import { normalizeId, type BuildContext, type Draft } from './build-tournament';
import type { Card } from './schema';

export function cardType(label: string): Card['type'] | null {
  const n = normalizeName(label);
  if (n.includes('amarill') || n === 'yellow') return 'yellow';
  if (n.includes('azul') || n === 'blue') return 'blue';
  if (n.includes('roj') || n === 'red') return 'red';
  return null;
}

export function buildCards(ctx: BuildContext, draft: Draft): Card[] {
  const views = ctx.viewsOf('cards');
  let rows: OfficialRow[];
  const stageOf = new Map<string, string | null>();
  if (views.length > 0) {
    rows = views.flatMap((v) => {
      const src = ctx.sourceOf(v);
      if (!src) {
        ctx.warn(`Tarjetas "${v.title}": base no disponible`);
        return [];
      }
      return src.rows.filter(
        (r) => matchesFilters(r, v.filters) && !stageOf.has(r.id) && !!stageOf.set(r.id, v.stage),
      );
    });
  } else {
    rows = ctx.source('cards')?.rows ?? [];
  }

  const index = <T extends { id: string }>(xs: T[]) =>
    new Map(xs.map((x) => [normalizeId(x.id), x]));
  const teams = index(ctx.teams);
  const players = index(draft.players);
  const matches = index(draft.matches);
  const first = (r: OfficialRow, aliases: readonly string[]) => {
    const id = asRelationIds(findProp(r.properties, aliases))[0];
    return id ? normalizeId(id) : undefined;
  };

  const cards: Card[] = [];
  for (const r of rows) {
    const teamKey = first(r, ALIASES.cardTeam);
    const playerKey = first(r, ALIASES.cardPlayer);
    const matchKey = first(r, ALIASES.cardMatch);
    const player = playerKey ? players.get(playerKey) : undefined;
    const team =
      (teamKey && teams.get(teamKey)) ||
      (player?.teamId ? teams.get(normalizeId(player.teamId)) : undefined);
    const match = matchKey ? matches.get(matchKey) : undefined;
    if (!team && !player && !match) continue; // de otro torneo (base compartida) o sin datos

    const label = asStrings(findProp(r.properties, ALIASES.cardType))[0] ?? '';
    const type = cardType(label);
    if (!type) {
      ctx.warn(`Tarjeta con tipo desconocido "${label}"; se omite`);
      continue;
    }
    if (playerKey && !player) ctx.warn('Tarjeta: referencia a un jugador que no está en el torneo');
    if (matchKey && !match) ctx.warn('Tarjeta: referencia a un partido que no está en el torneo');
    cards.push({
      id: r.id,
      type,
      playerId: player?.id ?? null,
      teamId: team?.id ?? null,
      matchId: match?.id ?? null,
      note:
        asStrings(findProp(r.properties, ALIASES.cardNote)).join(' ').replace(/\s+/g, ' ').trim() ||
        null,
      stage: stageOf.get(r.id) ?? null,
    });
  }

  // Más reciente primero; sin partido (o sin fecha) al final.
  const dateOf = (c: Card) => {
    const k = c.matchId ? matches.get(normalizeId(c.matchId))?.kickoff : null;
    return k ? `${k.date}T${k.time ?? '00:00'}` : '';
  };
  return cards
    .map((c, i) => ({ c, i, d: dateOf(c) }))
    .sort((a, b) => (a.d === b.d ? a.i - b.i : !a.d ? 1 : !b.d ? -1 : b.d.localeCompare(a.d)))
    .map((x) => x.c);
}

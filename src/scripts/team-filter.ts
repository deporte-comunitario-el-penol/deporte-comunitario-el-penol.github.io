/**
 * Filtro por equipo de la programación (US3), sincronizado con `?equipo=`.
 * Muestra/oculta las tarjetas ya renderizadas; sin framework.
 */
export const PARAM = 'equipo';

export function matchesTeam(cardTeams: string, team: string): boolean {
  return team === '' || cardTeams.split(' ').includes(team);
}

export function applyFilter(root: ParentNode, team: string): number {
  let visible = 0;
  for (const card of root.querySelectorAll<HTMLElement>('[data-match]')) {
    const show = matchesTeam(card.dataset.teams ?? '', team);
    card.hidden = !show;
    if (show) visible++;
  }
  for (const group of [...root.querySelectorAll<HTMLElement>('[data-group]')].reverse()) {
    group.hidden = !group.querySelector('[data-match]:not([hidden])');
  }
  return visible;
}

export function initTeamFilter(doc: Document = document): void {
  const select = doc.querySelector<HTMLSelectElement>('[data-team-filter]');
  const root = doc.querySelector<HTMLElement>('[data-schedule]');
  const status = doc.querySelector<HTMLElement>('[data-filter-status]');
  if (!select || !root) return;
  select.closest<HTMLElement>('[hidden]')?.removeAttribute('hidden');

  const update = (team: string) => {
    const n = applyFilter(root, team);
    if (status) {
      const name = select.selectedOptions[0]?.textContent ?? '';
      status.textContent = team ? `${n} ${n === 1 ? 'partido' : 'partidos'} de ${name}` : '';
    }
    const empty = doc.querySelector<HTMLElement>('[data-filter-empty]');
    if (empty) empty.hidden = n > 0;
  };

  const fromUrl = new URL(location.href).searchParams.get(PARAM) ?? '';
  if ([...select.options].some((o) => o.value === fromUrl)) select.value = fromUrl;
  update(select.value);

  select.addEventListener('change', () => {
    const url = new URL(location.href);
    if (select.value) url.searchParams.set(PARAM, select.value);
    else url.searchParams.delete(PARAM);
    history.replaceState(null, '', url);
    update(select.value);
  });
}

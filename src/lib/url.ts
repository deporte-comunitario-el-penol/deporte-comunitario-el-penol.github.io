/** Rutas internas con el prefijo base del sitio ("/" por defecto; ver BASE_PATH en astro.config.mjs). */
export function url(path = ''): string {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  return base + path.replace(/^\//, '');
}

/** Ficha de un equipo dentro de su torneo (US7). */
export const teamUrl = (tournamentSlug: string, teamSlug: string) => url(`torneos/${tournamentSlug}/equipos/${teamSlug}/`);

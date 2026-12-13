# Deporte Comunitario El Peñol

Sitio web (instalable como app) con los torneos de **Deporte Comunitario de El Peñol**:
programación de hoy, tablas de posiciones, resultados, goleadores, valla menos vencida, tarjetas,
reglamentos, noticias y patrocinadores.

👉 **https://deporte-comunitario-el-penol.github.io/**

Toda la información sale de la página pública de Notion "Deporte Comunitario". El sitio es de
solo lectura: **lo que se cambia en Notion aparece en el sitio**, sin tocar este repositorio.

## Para administradores de Notion

- **Actualización**: el sitio se vuelve a publicar solo cada 30 minutos. Para verlo antes:
  pestaña _Actions_ → _Desplegar_ → _Run workflow_ (tarda unos 2 minutos).
- **Qué se puede hacer desde Notion sin avisar a nadie**:
  - Agregar o quitar torneos en la portada (y sus disciplinas).
  - Agregar grupos, etapas ("Segunda Ronda", "Torneo A/B") o vistas de goleadores, valla y tarjetas.
  - Escribir en **Noticias** (texto, imágenes, videos, enlaces a Facebook) y cambiar los logos de
    **Patrocina**. Cualquier sección nueva de la portada también aparece.
  - Subir o reemplazar el **reglamento en PDF** de cada torneo.
- **Qué conviene no hacer**: renombrar o borrar propiedades de las bases (PTS, PJ, Goles, Grupo,
  Equipo 1/2, etc.). Si una falta, ese torneo sigue mostrando sus últimos datos válidos y los
  demás se actualizan normalmente.
- **Si algo no se ve**: revisar la ejecución más reciente en _Actions_ → _Desplegar_; el resumen
  indica torneo y problema.

## Para desarrolladores

Astro (sitio estático) + TypeScript + Tailwind, publicado en GitHub Pages. Los datos se leen de
Notion en tiempo de build (`scripts/fetch-data.ts`): el sitio público de Notion para descubrir la
estructura y la API oficial para los valores. El navegador nunca habla con Notion.

```bash
npm install
npm run dev:fixture     # sin token: datos de ejemplo
npm run fetch-data      # con NOTION_TOKEN en .env: datos reales
npm run dev
npm run check && npm test && npm run test:e2e
```

Especificación, plan y decisiones: [`specs/001-torneos-web-pwa/`](specs/001-torneos-web-pwa/).
Principios del proyecto: [`.specify/memory/constitution.md`](.specify/memory/constitution.md).
El token de Notion vive solo en `.env` (ignorado por git) y en el secreto `NOTION_TOKEN` del repo.

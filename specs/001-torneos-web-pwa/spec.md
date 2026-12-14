# Feature Specification: Sitio de torneos Deporte Comunitario (PWA)

**Feature Branch**: `001-torneos-web-pwa`

**Created**: 2026-12-10

**Status**: Draft

**Input**: User description: "Sitio web responsive (PWA) que muestra los torneos de Deporte Comunitario de El Peñol con la información de Notion: portada con programación de hoy por disciplina, noticias y patrocinadores; lista de torneos; y por cada torneo: tabla de posiciones por grupo, programación y resultados, goleadores, valla menos vencida, tarjetas y reglamento."

## Clarifications

### Session 2026-12-13

- Q: ¿Se muestran títulos de la página de Notion como "Segunda Ronda" o "Torneo A" / "Torneo B"?
  → A: Sí. Son etapas del torneo (ronda o división en la misma página); se muestran para que la
  gente sepa en qué ronda está el torneo (FR-011).

## User Scenarios & Testing *(mandatory)*
- Q: ¿Se muestra la cancha de cada partido? → A: Sí, cuando la Programación del torneo tiene la propiedad `Cancha` con valor (hoy Fútbol 7 y Torneo Femenino); se muestra en la tarjeta del partido, en la portada, la programación y la ficha de equipo.
- Q: ¿Se muestra la columna `Nota` de las tarjetas? → A: Sí; el administrador la usa para las fechas de sanción (p. ej. "6 FECHAS DE EXPULSION"). Se muestra junto a la tarjeta en Tarjetas y en la ficha de equipo. `Pagada` sigue sin mostrarse.

### User Story 1 - Consultar la tabla de posiciones de un torneo (Priority: P1)

Un aficionado, jugador o delegado abre el sitio desde su celular, elige un torneo de la lista
(agrupada por disciplina) y ve la tabla de posiciones de cada grupo: posición, equipo, partidos
jugados, ganados, empatados, perdidos, goles a favor, goles en contra, diferencia de gol y
puntos, en el mismo orden y con los mismos valores que en Notion.

**Why this priority**: es la consulta más frecuente y la razón principal por la que la gente
entra hoy a la página de Notion, que en celular obliga a hacer zoom y scroll lateral.

**Independent Test**: abrir el sitio en un celular de 360 px de ancho, entrar a "Torneo
Veredal" y comparar cada fila de la tabla del Grupo A con la de Notion.

**Acceptance Scenarios**:

1. **Given** la lista de torneos, **When** el usuario toca "Torneo Veredal", **Then** ve
   una sección por cada grupo (A, B, C) con su tabla de posiciones.
2. **Given** una tabla de posiciones en un celular, **When** el usuario la mira, **Then** el
   nombre del equipo, PTS y PJ se leen sin hacer zoom ni scroll horizontal de la página; las
   demás columnas son accesibles sin salir de la pantalla.
3. **Given** que en Notion un equipo tiene 12 PTS, **When** el sitio se actualiza,
   **Then** el sitio muestra 12 PTS para ese equipo.
4. **Given** un torneo sin grupos, **When** el usuario lo abre, **Then** ve una única tabla.

---

### User Story 2 - Ver la programación de hoy (Priority: P1)

Al abrir el sitio, la portada muestra los partidos programados para hoy, agrupados por
disciplina (Fútbol, Fútbol de salón, Fútbol 7, Fútbol 8) y por torneo, con hora, equipos y,
si ya se jugó, el marcador.

**Why this priority**: responde la pregunta "¿quién juega hoy y a qué hora?", que es la
segunda consulta más común y la que se hace con el celular en la mano yendo a la cancha.

**Independent Test**: en un día con partidos cargados en Notion, abrir la portada y verificar
que aparecen exactamente los partidos de esa fecha, con sus horas.

**Acceptance Scenarios**:

1. **Given** hay partidos con fecha de hoy en varios torneos, **When** el usuario abre la
   portada, **Then** los ve agrupados por disciplina y torneo, ordenados por hora.
2. **Given** no hay partidos hoy, **When** el usuario abre la portada, **Then** ve un mensaje
   "No hay partidos programados para hoy" y los próximos partidos programados (si existen).
3. **Given** un partido de hoy ya marcado como jugado, **When** el usuario lo ve, **Then**
   aparece el marcador final; si se ganó por W, se indica.
4. **Given** el usuario abrió el sitio ayer y lo reabre hoy, **When** carga la portada,
   **Then** "hoy" corresponde a la fecha actual en Colombia, no a la del día anterior.

---

### User Story 3 - Revisar programación y resultados de un torneo (Priority: P2)

Dentro de un torneo, el usuario ve todos los partidos: próximos (fecha, hora, equipos) y
jugados (marcador), agrupados por fecha y por fase del torneo, y puede filtrar por equipo.

**Why this priority**: complementa la tabla; los equipos lo usan para saber cuándo juegan.

**Independent Test**: abrir un torneo, filtrar por un equipo y verificar que aparecen todos
sus partidos y ningún otro.

**Acceptance Scenarios**:

1. **Given** un torneo con partidos jugados y pendientes, **When** el usuario abre
   "Programación y resultados", **Then** ve primero los próximos partidos y luego los
   resultados, agrupados por fecha y fase.
2. **Given** el usuario elige un equipo en el filtro, **When** se aplica, **Then** solo se
   muestran los partidos de ese equipo.

---

### User Story 4 - Ver estadísticas individuales del torneo (Priority: P2)

Dentro de un torneo, el usuario consulta: goleadores (jugador, equipo, goles), valla menos
vencida (arquero, equipo, goles recibidos) y tarjetas (jugador, equipo, tipo de tarjeta,
partido).

**Why this priority**: es lo que más se comparte entre jugadores después de cada fecha.

**Independent Test**: abrir "Goleadores" de un torneo y comparar el top 10 con Notion.

**Acceptance Scenarios**:

1. **Given** un torneo con goles registrados, **When** el usuario abre "Goleadores",
   **Then** ve la lista ordenada de mayor a menor número de goles.
2. **Given** un torneo con arqueros registrados, **When** abre "Valla menos vencida",
   **Then** ve la lista ordenada de menos a más goles recibidos.
3. **Given** tarjetas registradas, **When** abre "Tarjetas", **Then** ve cada tarjeta con
   su tipo (amarilla, azul, roja) identificable por color y por texto.
4. **Given** un torneo que en Notion no tiene alguna de estas estadísticas, **When** el
   usuario abre el torneo, **Then** esa sección no aparece (en lugar de mostrarse vacía).

---

### User Story 5 - Instalar la app en el celular (Priority: P2)

El usuario puede instalar el sitio en la pantalla de inicio de Android o iPhone y abrirlo
como una app; si no tiene conexión, ve los últimos datos descargados con su fecha.

**Why this priority**: es la vía gratuita de distribución móvil y reemplaza la guía
"Instalar nuestra aplicación en iOS o Android" que existe hoy en Notion.

**Independent Test**: instalar el sitio en un Android y un iPhone, activar modo avión y
abrirlo.

**Acceptance Scenarios**:

1. **Given** un Android con Chrome, **When** el usuario visita el sitio, **Then** puede
   instalarlo y aparece con ícono y nombre propios.
2. **Given** un iPhone con Safari, **When** el usuario toca "Cómo instalar", **Then** ve
   instrucciones paso a paso para agregarlo a inicio.
3. **Given** el usuario ya abrió el sitio antes, **When** lo abre sin conexión, **Then** ve
   las páginas visitadas con un aviso "Sin conexión · datos del <fecha y hora>".

---

### User Story 6 - Noticias, patrocinadores y contenido libre (Priority: P3)

Todo el contenido "libre" que los administradores publiquen en Notion aparece en el sitio tal
como lo organizaron: en la portada, las secciones Noticias, Patrocina y cualquier sección nueva
que agreguen (texto, imágenes, enlaces, videos, avisos destacados); en cada torneo, el reglamento
(abrir o descargar) y los avisos, textos o imágenes que pongan en su página.

**Why this priority**: es contenido de apoyo, pero cambia con frecuencia (p. ej. una imagen
nueva en Noticias) y debe reflejarse sin tocar el sitio.

**Independent Test**: agregar una imagen y un párrafo bajo "Noticias" en Notion, forzar la
actualización y verlos en la portada en el mismo orden; abrir el reglamento del Torneo Veredal.

**Acceptance Scenarios**:

1. **Given** la sección "Noticias" en Notion tiene un texto, una imagen y un enlace, **When** el
   sitio se actualiza, **Then** la portada muestra los tres, en ese orden, con estilo del sitio.
2. **Given** los administradores agregan en la portada de Notion una sección nueva con un
   encabezado (p. ej. "Inscripciones"), **When** el sitio se actualiza, **Then** aparece como
   una sección más de la portada.
3. **Given** se quita una imagen o una sección en Notion, **When** el sitio se actualiza,
   **Then** deja de aparecer.
4. **Given** un torneo con reglamento en Notion, **When** el usuario toca "Reglamento",
   **Then** se abre el documento.
5. **Given** la página de un torneo en Notion tiene un aviso o imagen propia, **When** el
   usuario abre el torneo, **Then** ve ese contenido en un bloque "Información" del torneo.
6. **Given** un tipo de contenido que el sitio no sabe mostrar (p. ej. un formulario embebido),
   **When** el sitio se actualiza, **Then** se muestra como enlace si tiene URL, o se omite sin
   romper la página.

---

### User Story 7 - Ver la ficha de un equipo (Priority: P3)

Al tocar un equipo (en la tabla, en un partido o en una estadística), el usuario ve una ficha
con su posición y grupo, sus partidos jugados y pendientes, sus goleadores y sus tarjetas en
ese torneo.

**Why this priority**: no existe en Notion y mejora mucho la experiencia de cada equipo, pero
no es indispensable para el lanzamiento.

**Independent Test**: tocar un equipo en la tabla y comparar sus partidos con la programación
del torneo.

**Acceptance Scenarios**:

1. **Given** la tabla de posiciones, **When** el usuario toca un equipo, **Then** ve su
   ficha con posición, partidos, goleadores y tarjetas de ese torneo.

---

### Edge Cases

- Un torneo está en Notion pero aún no tiene equipos o partidos: el torneo aparece con el
  mensaje "Aún no hay información publicada" en las secciones vacías.
- Un torneo tiene una propiedad renombrada o un dato inválido: ese torneo muestra los datos
  que sí son válidos (o no se actualiza) y los demás torneos se publican normalmente; los
  administradores reciben un aviso.
- Notion no responde durante una actualización: el sitio sigue mostrando la última versión
  publicada.
- Un partido no tiene hora: aparece con la fecha y "Hora por confirmar".
- Un partido se ganó por W (no presentación): se muestra la "W" en lugar del marcador numérico.
- Empates en la tabla de posiciones: se respeta exactamente el orden que define Notion.
- Nombres de equipos o jugadores muy largos: se recortan con puntos suspensivos en móvil y se
  ven completos al tocar o en pantallas grandes.
- Se quita un torneo de la portada de Notion: desaparece del sitio (lista, portada, sus
  páginas) en la siguiente actualización, aunque antes hubiera tenido errores; quien abra un
  enlace viejo ve "Página no encontrada" con enlace a la lista de torneos.
- Una disciplina se queda sin torneos: deja de mostrarse. Aparece una disciplina nueva en la
  portada de Notion: se muestra con su nombre tal cual.
- Se agrega o quita un grupo, o una sección (p. ej. Tarjetas) en un torneo: las pestañas y
  tablas del torneo se ajustan solas.
- Una sección de contenido libre queda vacía en Notion: no se muestra en el sitio.
- Una imagen sin texto alternativo: se usa el pie de foto o el título de la sección.
- Se crea un torneo nuevo en Notion: aparece en el sitio en la siguiente actualización sin que
  nadie tenga que modificar el sitio.

## Requirements *(mandatory)*

### Functional Requirements

**Fuente y actualización de datos**

- **FR-001**: El sistema DEBE obtener todos los datos deportivos del espacio de Notion
  "Deporte Comunitario" y NO DEBE modificar nada en Notion.
- **FR-002**: El sistema DEBE actualizar los datos publicados automáticamente al menos cada
  60 minutos, y permitir a un administrador forzar una actualización inmediata.
- **FR-003**: Cada página DEBE mostrar la fecha y hora de la última actualización de datos (en
  las páginas de un torneo, la fecha de los datos de ese torneo).
- **FR-004**: Los valores calculados en Notion (PJ, PG, PE, PP, GF, GC, DG, PTS, goles,
  goles recibidos, número de tarjetas) DEBEN mostrarse exactamente como los calcula Notion, y el
  orden de las tablas DEBE coincidir con el orden definido en Notion.
- **FR-005**: Un torneo con datos inválidos NO DEBE impedir que los demás torneos se publiquen
  correctamente (las altas y bajas se rigen por FR-024).
- **FR-006**: Se muestran todos los torneos que aparecen enlazados en la portada de Notion. El
  sitio NO DEBE incluir torneos finalizados ni un histórico de temporadas anteriores.

**Portada**

- **FR-007**: La portada DEBE mostrar la programación del día actual (zona horaria de
  Colombia) agrupada por disciplina y torneo, con hora, equipos y marcador si ya se jugó.
- **FR-008**: Si no hay partidos hoy, la portada DEBE mostrar los próximos partidos
  programados (máximo 10) y un mensaje que lo indique.
- **FR-009**: La portada DEBE dar acceso a la lista de torneos agrupados por disciplina y DEBE
  mostrar las secciones de contenido libre de la portada de Notion (Noticias, Patrocina y
  cualquier otra que se agregue), con su contenido y en el orden de Notion.

**Torneo**

- **FR-010**: Cada torneo DEBE tener su propia página con secciones: Posiciones, Programación
  y resultados, Goleadores, Valla menos vencida, Tarjetas y Reglamento. Las secciones sin datos
  en Notion se omiten.
- **FR-011**: La tabla de posiciones DEBE mostrarse por grupo cuando el torneo tenga grupos,
  con las columnas en el orden de Notion: posición, equipo, PTS, PJ, PG, PE, PP, GF, GC, DG (y JL si existe). Si la página de Notion
  divide el torneo en **etapas** (títulos como "Segunda Ronda" o "Torneo A" / "Torneo B"), las
  tablas se muestran bajo el título de su etapa, y la etapa (si es única) se ve en el encabezado
  de todas las páginas del torneo.
- **FR-012**: Programación y resultados DEBE separar próximos partidos de partidos jugados,
  agruparlos por fecha y fase, indicar victorias por W y permitir filtrar por equipo.
- **FR-013**: Goleadores DEBE ordenarse por goles (descendente), valla menos vencida por goles
  recibidos (ascendente) y tarjetas por fecha del partido (más reciente primero).
- **FR-014**: Los tipos de tarjeta DEBEN distinguirse por color y por texto (no solo color).
- **FR-015**: El reglamento DEBE poder abrirse y descargarse cuando exista en Notion.
- **FR-016**: Al tocar un equipo, el sistema DEBE mostrar su ficha en ese torneo: posición,
  grupo, partidos jugados y pendientes, goleadores y tarjetas.

**Experiencia y plataforma**

- **FR-017**: Todas las pantallas DEBEN funcionar sin scroll horizontal de página desde 360 px
  de ancho hasta escritorio, y adaptarse a tablet.
- **FR-018**: Toda la interfaz DEBE estar en español, con fechas en formato colombiano (p. ej.
  "sáb 6 dic · 9:00 p. m.").
- **FR-019**: El sitio DEBE poder instalarse como app en Android e iOS, con nombre e ícono
  propios, e incluir una página "Cómo instalar" con instrucciones para cada sistema.
- **FR-020**: Las páginas visitadas DEBEN poder consultarse sin conexión, mostrando un aviso con
  la fecha de los datos.
- **FR-021**: Cada torneo y sección DEBE tener una dirección (URL) propia que se pueda compartir
  (p. ej. por WhatsApp) y abrir directamente.
- **FR-022**: El sitio NO DEBE requerir registro ni inicio de sesión para ningún contenido.
- **FR-023**: El sitio NO DEBE mostrar datos internos de administración que no sean visibles
  en la página pública de Notion (p. ej. si una tarjeta está pagada). La `Nota` de una tarjeta
  (p. ej. "6 FECHAS DE EXPULSION") sí se muestra: el administrador la usa para informar sanciones.

**Contenido dinámico**

- **FR-024**: Torneos, disciplinas, grupos y secciones de torneo DEBEN aparecer y desaparecer
  según lo que haya en Notion en cada actualización, sin cambios en el sitio. Un torneo quitado
  de la portada de Notion NO DEBE seguir publicándose (ni siquiera como respaldo de datos
  anteriores).
- **FR-025**: El contenido libre (secciones de la portada y bloque "Información" de cada torneo)
  DEBE mostrar al menos: títulos, párrafos con formato básico y enlaces, listas, imágenes con pie
  de foto, avisos destacados (callouts), citas, separadores, enlaces/bookmarks, videos (embebido
  si es de YouTube o Facebook; si no, enlace) y archivos (enlace de descarga), respetando el
  orden y las columnas de Notion (en móvil, una debajo de otra).
- **FR-026**: Un tipo de bloque no soportado DEBE mostrarse como enlace si tiene URL u omitirse,
  y registrarse como aviso para los administradores; nunca debe romper la página ni el build.

### Key Entities

- **Disciplina**: modalidad deportiva (Fútbol, Fútbol de salón, Fútbol 7, Fútbol 8). Agrupa
  torneos.
- **Torneo**: competencia con nombre, disciplina, reglamento opcional, grupos opcionales y
  fases. Contiene equipos, partidos, jugadores y tarjetas.
- **Grupo**: subdivisión de un torneo (A, B, C…) con su propia tabla de posiciones.
- **Equipo**: participante de un torneo, con grupo y estadísticas de tabla (PJ, PG, PE, PP, GF,
  GC, DG, PTS, tarjetas).
- **Partido**: enfrentamiento entre dos equipos de un torneo, con fecha y hora, fase, estado
  (pendiente/jugado), marcador y victoria por W.
- **Jugador**: integrante de un equipo, con goles, indicador de arquero y goles recibidos.
- **Tarjeta**: sanción a un jugador en un partido, con tipo (amarilla, azul, roja).
- **Sección de contenido**: bloque de contenido libre con título opcional (Noticias, Patrocina,
  otras secciones de la portada, "Información" de un torneo) y una lista ordenada de bloques
  (texto, imagen, enlace, video, archivo…).
- **Actualización de datos**: momento en que se obtuvo la última copia de los datos.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un usuario encuentra la tabla de posiciones de un torneo en máximo 2 toques desde
  la portada y en menos de 10 segundos.
- **SC-002**: En un celular de gama media con conexión 4G (referencia: perfil móvil por defecto
  de Lighthouse, con CPU y red limitadas), la portada y cualquier página de
  torneo se muestran en menos de 2 segundos.
- **SC-003**: El 100 % de los valores de posiciones, resultados y estadísticas coinciden con
  Notion después de cada actualización (verificado en 3 torneos de muestra).
- **SC-004**: Un cambio hecho en Notion se ve en el sitio en máximo 60 minutos, o en menos de 5
  minutos si un administrador fuerza la actualización.
- **SC-005**: Ninguna pantalla requiere zoom ni scroll horizontal de página en anchos de 360 px
  a 1440 px.
- **SC-006**: El sitio se instala y abre sin conexión en Android (Chrome) e iPhone (Safari).
- **SC-007**: Cumple accesibilidad básica: contraste suficiente, áreas táctiles de al menos
  44 px y navegación completa con teclado.
- **SC-008**: Agregar o quitar un torneo, o cambiar el contenido de Noticias/Patrocina (incluidas
  imágenes), no requiere ningún cambio en el sitio, solo en Notion, y se refleja en la siguiente
  actualización.
- **SC-009**: El costo mensual de operación del sitio es 0.

## Assumptions

- Los usuarios son habitantes de El Peñol y alrededores, mayormente en celular; no se
  requiere soporte multilenguaje.
- Los administradores siguen cargando la información en Notion como hoy; el sitio se adapta a
  la estructura actual (cada torneo con sus propias bases de datos).
- Los torneos visibles son los enlazados en la portada de Notion; los administradores ocultan
  un torneo quitándolo de la portada.
- Las secciones de la portada se delimitan por sus encabezados en Notion; la "Programación de
  hoy" y los accesos por disciplina se generan con datos, y el resto se trata como contenido
  libre.
- Un retraso de hasta 60 minutos respecto a Notion es aceptable; no se requieren resultados
  en vivo durante los partidos.
- La disciplina de cada torneo se toma de la sección de la portada de Notion donde aparece.
- El administrador del espacio de Notion concede acceso de lectura para que el sitio pueda
  obtener los datos, incluidos los valores calculados.
- La distribución en Play Store / App Store queda fuera del alcance de esta feature.

# SNAPSHOT: arquitectura actual (16 de noviembre de 2026, tarde)

Web estática en **Astro** publicada en GitHub Pages: **https://xbuyerteamacademy.com** (repositorio público
`kAsrAWiiibit/xbuyer-web`; cada push a `main` despliega con `.github/workflows/desplegar.yml`). Reglas en
`CLAUDE.md`; pendientes en `BACKLOG.md`; comandos, contenido y fotos en `README.md`; producto en `PRODUCT.md`.

## Páginas

| Ruta | Qué es | Archivo |
| --- | --- | --- |
| `/` | Dos caminos (Academy amarillo, Cup azul): logo grande y título con chute | `src/pages/index.astro` |
| `/academy/` | Portada con chute, quiénes somos, Torneos 2027 (8 tarjetas), palmarés (marcador + vitrina), «Nueva piel» con ropa opcional en desplegable, contacto | `src/pages/academy/index.astro` |
| `/academy/torneos/<slug>/` | Ficha de cada torneo 2027: logo grande, precio, qué incluye, categorías, programa y **formulario de inscripción integrado** (`#inscripcion`) | `src/pages/academy/torneos/[torneo].astro` |
| `/academy/preinscripcion/` | Texto de la organización y **formulario de preinscripción integrado** (`#formulario`) | `src/pages/academy/preinscripcion.astro` |
| `/cup/` | Portada con chute, qué la hace diferente, Torneos (Valencia, Madrid, Barcelona), ediciones anteriores, patrocinador, contacto | `src/pages/cup/index.astro` |
| `/cup/<ciudad>/` | Cada torneo de la Cup: logo de la Cup grande, inscripción (formulario integrado en `#inscripcion` en Madrid y Barcelona; Valencia, cerrada), app («En construcción»), qué incluye, categorías, normativa, sede | `src/pages/cup/[edicion].astro` |
| `/privacidad/`, `/soporte/` | Textos de la app (`src/data/legal/legal.json`, los sube la app; política definitiva, sin marca de borrador), sin la etiqueta «En construcción»; privacidad + sección web «Inscripciones y preinscripción desde la web» (base legal, consentimiento de salud y plazos) | `src/pages/privacidad.astro`, `src/data/privacidad-web.ts` |
| `/aviso-legal/`, `/404` | Legal de la web y «Fuera de juego» | |
| `/prototipos/tunel/` | Prototipo del túnel; solo en desarrollo y borradores | `src/pages/prototipos/[nombre].astro` |

## Datos (nada escrito en las plantillas)

- Textos: `contenido/textos.md` (lo lee `src/lib/textos.ts`, le da forma `src/data/contenido.ts`). Interfaz: `src/i18n/ui.ts`.
- Torneos 2027: `src/data/torneos-2027.ts` (de los PDF de `contenido/torneos-2027/`, fuera de git).
- Logos de los torneos: `src/fotos/torneos/<logo>.png`, sin recuadro, directamente sobre el fondo
  (`LogoTorneo.astro`, prop `fondo: 'oscuro' | 'claro'`). Se recortan de los PDF con `scripts/recortar-png.mjs` y
  después se pasa `node scripts/logos-torneos.mjs`: limpia el borde (sin halo), ajusta el recorte y crea
  `<logo>--oscuro.png` (blanco: 1900, Copa UniQ, MIC7, texto de Donosti) y `<logo>--claro.png` (MadCup con lo
  blanco en marino, MedCup con «MED» relleno). Salen en las tarjetas de Torneos 2027 (azul, `oscuro`) y en la ficha
  de cada torneo (amarillo, `claro`; grande y centrado: caja 4:3 en su columna en escritorio, 84 % del ancho en el
  móvil; es el LCP de la ficha). El palmarés
  usa los trofeos y el menú solo texto.
- Ropa opcional (desplegable en `/academy/#equipacion`): las prendas sin fondo, directamente sobre el amarillo.
- App oficial: `cup.app` en `src/data/contenido.ts` (`publicada: true` desde el 27/11/2026, con los enlaces de App Store
  y Google Play). Botones de descarga en «¿Qué hace diferente…?» (razones que mencionan la app, `.razon__tiendas`) y en
  el bloque `#app` de Valencia. Con `publicada: false` volvería `AppEnConstruccion.astro` («En construcción», sin
  enlaces). Las páginas legales (`/privacidad/`, `/aviso-legal/`, `/soporte/`) no llevan ninguna de las dos cosas.
- Torneos de la Cup: `src/data/cup-ediciones.ts`; normativa común `src/data/normativa.ts` (PDF en `public/normativa/`).
- Equipación y ropa opcional: `src/data/equipacion.ts` (prendas en `src/fotos/equipacion/*.png`, recortadas de los PDF).
- Patrocinador: `src/data/patrocinadores.ts`. Fechas: `src/lib/fechas.ts`. Fotos: `src/data/fotos.json`.
- Pendientes: `pendiente()` / `[pendiente: …]` → la build los oculta y los lista (`src/lib/pendiente.ts`); si uno
  llega al HTML, la build falla.

## Formularios de inscripción integrados

- `npm run formularios` (`scripts/formularios.mjs`) abre la página pública de cada Google Form enlazado en
  `formulario:` de `torneos-2027.ts` y `cup-ediciones.ts` y guarda su estructura en `src/data/formularios.json`
  (preguntas, opciones, obligatorias, `entry.*`, URL `formResponse`). No envía nada. `--comprobar` solo compara.
- Modo **propio** (nuestro diseño) si todo se puede reproducir; modo **marco** (iframe en un recuadro) si el form pide
  iniciar sesión, sube archivos, tiene secciones/saltos, validaciones, cuadrículas o tipos desconocidos.
- `src/components/FormularioInscripcion.astro`: pinta los campos, valida, envía con `fetch` `no-cors` al
  `formResponse` (fechas como `_year/_month/_day`), muestra «Inscripción enviada» o error, bloquea el botón al enviar,
  campo trampa para robots y aviso si el mismo dispositivo ya envió el mismo DNI/nombre a ese torneo (huella SHA-256
  en `localStorage`). Sin JavaScript, el form se envía directamente al Google Form en otra pestaña.
- Alergias o intolerancias (campo de texto cuyo título las menciona): al escribirlas aparece la casilla «Consiento que
  la organización trate estos datos de salud…». Sin marcarla, el primer envío avisa y el segundo manda el resto sin ese
  campo. Si el Google Form trae su propia casilla de consentimiento de salud (una opción con «consiento/consentimiento»
  y «salud/alergia»), no se pinta aparte: nuestra casilla usa su `entry.*` y se envía también. Sin JavaScript no se
  comprueba.
- `src/lib/formularios.ts`: `formularioDe(url)`; si hay enlace y el JSON no lo trae, la build falla.
- Prop `tipo: 'preinscripcion'`: los mensajes dicen «preinscripción». Pistas de teclado (email, teléfono, nombre) por
  el título de la pregunta, sin validar más que Google. Erratas del Google Form corregidas solo al mostrarlas
  (`CORRECCIONES`: «Lateral izquiero», «Correo electronico»).
- Estado: los 8 torneos 2027, la preinscripción y la Xbuyer Cup Madrid y Barcelona, todos en modo propio. Los de la
  Cup son de equipo (4 preguntas: nombre completo, correo, teléfono y categoría; Madrid una sola categoría, Barcelona
  varias), sin alergias, así que no llevan casilla de consentimiento de salud. El aviso de envío repetido se basa en
  el nombre (no hay DNI). Prop `retiradas` (de `opcionesRetiradas` de cada edición): opciones del Google Form que la
  organización ha descartado y no se muestran (hoy, «Infantil Femenino» en Madrid y Barcelona).

## Movimiento

`TituloChute.astro` (títulos de `/`, `/academy/`, `/cup/`; Web Animations API, solo transform, quieto con
«Reducir movimiento» o sin JS), `Marcador.astro`, `Campo.astro`, vitrina de trofeos (CSS: flotan y giran, sin sombra), `Tunel.astro` (prototipo).

## MyTeamInfo (portal de equipos, rama `madrid-portal`)

`src/pages/myteaminfo/index.astro` (página y estilos) + `src/lib/portal/`: `logic.ts` (reglas puras: DNI/NIE, categoría, nombre abreviado,
revisión antes de enviar, CSV; probadas en `logic.test.ts` con `npm test`), `api.ts` (cliente de Supabase por `fetch`, sesión en
sessionStorage) y `app.ts` (pantallas en DOM a mano; todo texto de usuario con textContent). Datos y reglas en el servidor (funciones
`portal_*` del proyecto de la app). Variables de la build: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `PUBLIC_PORTAL_DOMAIN`,
`PUBLIC_PORTAL_TOURNAMENT`. `noindex`. Sin datos personales en el repositorio.

## Publicación

- `npm run build` → `dist/` (dominio de `src/data/sitio.mjs`, CNAME, sitemap, robots).
- DNS en Namecheap; `www`, `http` y github.io redirigen a `https://xbuyerteamacademy.com`.
- Las URL antiguas `kasrawiiibit.github.io/xbuyer-cup-privacidad/` y `/soporte/` redirigen (repositorio
  `xbuyer-cup-privacidad`). La app usa `/privacidad/` y `/soporte/`.

- **27/11/2026 — Sede «Sant Gregorio».** El nombre de la sede de Valencia en `cup-ediciones.ts` (antes «Sant Gregori»).
- **17/12/2026 — Administrador de la organización solo del portal (rama `madrid-org-admin`).** `src/lib/portal/logic.ts`: `AccountStatus` (con `org_admin`), `entryStep` (contraseña / caducada / seguir) y `passwordLead`; `app.ts` los usa y enseña «Cambiar contraseña» también al `org_admin` (a los administradores con perfil de Gestión no: el servidor no los reconoce como responsables). El servidor ya impone el bloqueo con la temporal; la web solo decide qué enseñar.
- **27/11/2026 — App en las tiendas.** `cup.app.publicada: true` con los enlaces de las dos tiendas; botones de
  descarga en `/cup/` y `/cup/valencia/` en lugar de «En construcción».
- **13/11/2026 — Sin precios.** `src/data/precios.ts` (`mostrarPrecios = false`) oculta el precio de los torneos 2027
  (ficha, descripción y `offers` de los datos estructurados) y de la ropa opcional (solo nombres). Build sin «€».

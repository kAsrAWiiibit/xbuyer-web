# BACKLOG

> **RESUME HERE** (17 de diciembre de 2026): **rama `madrid-org-admin` (sin fusionar ni desplegar; falta el OK de Adam).** `/myteaminfo/` reconoce `org_admin` en `portal_account_status` (administrador de la organización solo del portal): con la temporal sin cambiar enseña «Elige tu contraseña» (texto de administración), con la temporal caducada sale con aviso, y tras elegirla entra al panel y puede cambiarla desde la cabecera (`entryStep`, `passwordLead` en `src/lib/portal/logic.ts`, 5 tests nuevos; simulacro del proyecto de la app con 5 comprobaciones nuevas). Después de desplegar, Adam crea la cuenta de Borja (`scripts/portal-admin.ts` del proyecto de la app) para que los 7 días empiecen cuando ya pueda usarla. Lo anterior sigue vigente:
>
> **RESUME HERE** (14 de diciembre de 2026, noche): **MyTeamInfo, portal de equipos de Madrid, en la rama `madrid-portal` (sin
> fusionar ni publicar).** Página `/myteaminfo/` (`src/pages/myteaminfo/index.astro`, `src/lib/portal/`): acceso por responsable,
> equipos con formulario guiado y borrador (datos del equipo, logo, colores, jugadores con fecha de nacimiento y documento,
> cuerpo técnico, resumen y envío con confirmación del consentimiento), y panel de la organización (lista, ver y corregir, hoja
> del campo con «Verificado», aprobar logos, ajustes, registro de accesos, exportación CSV). Habla con el Supabase de la app (los
> datos están en el esquema privado `portal` del proyecto de la app, ver su `BACKLOG.md`); la web no guarda nada. **Solo código en
> este repositorio (público): ningún dato ni contraseña.** URL y clave pública de Supabase por `PUBLIC_SUPABASE_URL` y
> `PUBLIC_SUPABASE_ANON_KEY` en la build (GitHub → Variables); sin ellas la página dice «no configurado». `npm test` prueba la lógica
> (`src/lib/portal/logic.test.ts`); el simulacro completo con equipos ficticios está en el proyecto de la app
> (`node scripts/portal-simulacro.mjs`). **Publicar = push a `main`: solo con el OK de Adam**, y antes la organización tiene que aprobar la
> política de privacidad y hay que configurar las variables de GitHub.
>
> Antes (27 de noviembre de 2026, tarde): la sede de Valencia es **«Campo de Fútbol Sant Gregorio»** (no «Sant
> Gregori»; `src/data/cup-ediciones.ts`), corregida en `/cup/` y `/cup/valencia/` (también el enlace de «Cómo llegar»).
>
> Antes (27 de noviembre de 2026): **la app está en las dos tiendas.** `cup.app.publicada: true` con los
> enlaces de App Store y Google Play (comprobados: 200 y la ficha de Xbuyer Cup). Botones de descarga en lugar de «En
> construcción» en «¿Qué hace diferente…?» (`/cup/`) y en el bloque de la app de Valencia. Build de 19 páginas, sin «En
> construcción» y sin «€».
>
> Antes (16 de noviembre de 2026, tarde): confirmado por la organización y publicado: retransmisiones por
> **YouTube** (no por la app; sin enlace hasta tener la URL del canal), **sin Infantil femenino** en las tres ediciones
> (también retirado del formulario de la web: `opcionesRetiradas` en `src/data/cup-ediciones.ts`) y **Cadete en
> Barcelona** (fútbol 11, dos partes de 20 minutos). Siguen ocultos el campo de Barcelona y la G13 de la Yellow Cup.
> Siguiente: que la organización corrija sus Google Forms de la Cup (ver «Pendiente de la organización»).
> Antes (16 de noviembre de 2026, mañana): **formularios de la Xbuyer Cup Madrid y Barcelona integrados** (modo
> propio, como los torneos 2027): enlaces en `src/data/cup-ediciones.ts`, `npm run formularios`, sin botón de email.
> Comprobados en móvil y escritorio con envíos simulados (fetch interceptado; ningún envío real). Publicado. Antes (13 de noviembre de 2026): **sin precios** en toda la web (`src/data/precios.ts`, importes guardados
> en `src/data/`; build sin ningún «€»). La preinscripción ya estaba integrada como los torneos (formulario propio;
> `npm run formularios -- --comprobar` sin cambios): comprobada en la build. Publicado. Antes (11 de noviembre de 2026): política de privacidad definitiva (revisada por la organización): apartado
> de inscripciones con base legal y plazos, casilla de consentimiento de salud en los formularios y sin «En construcción»
> en las páginas legales. Antes: (12 de noviembre de 2026, noche): logos de las fichas de torneo grandes y centrados; quitados todos los sombreados (eco de los logos en la portada
> y en las páginas de torneo, sombra bajo los trofeos) y el fondo blanco de la sudadera y la mochila. Falta borrar el
> repositorio de la vista previa `kAsrAWiiibit/xbuyer-web-preview` (gh necesita
> `gh auth refresh -h github.com -s delete_repo`). Siguiente: Infantil femenino de la Cup y una inscripción real de prueba (ver abajo).

## Pendiente de la organización

- Casilla de consentimiento de salud en los Google Forms de los torneos (la pide la organización). Que **no sea
  obligatoria** en Google (si no, se rechazan las inscripciones sin alergias). Cuando esté: `npm run formularios`,
  comprobar que la casilla deja de pintarse aparte y que su `entry.*` va en el envío.
- **Google Forms de la Cup:** el de **Barcelona no tiene Cadete**, así que desde la web no se puede inscribir un
  equipo Cadete (la web no puede añadir opciones que Google no acepta). Añadir «Cadete» en su pregunta de categoría.
  Y quitar «Infantil Femenino» de los de Madrid y Barcelona (la web ya no lo enseña). Después: `npm run formularios`,
  revisar el diff y vaciar `opcionesRetiradas` en `src/data/cup-ediciones.ts`.
- URL del canal de YouTube de la Cup, para enlazarlo en «Retransmisiones en directo» (`contenido/textos.md`).
- Los PDF de normativa de la Cup (Valencia, Madrid, Barcelona) aún listan Infantil femenino (corregir en el original).
- Logos originales en buena calidad (sobre todo MedCup, Swit Cup, Donosti Cup y Central Cup).
- Una inscripción real de prueba desde la web en un torneo 2027 y en la Cup Madrid o Barcelona (no se hicieron envíos
  de prueba a los formularios reales): comprobar que llega a la hoja de cálculo y borrar esa fila.
- Fichas de App Store y Google Play con las URL nuevas (privacidad, soporte y eliminación de datos:
  `https://xbuyerteamacademy.com/soporte/#eliminar-datos`) y enlaces de la app en las tiendas.
- Palmarés: año y categoría de los demás títulos de Costa Daurada y Copa UniQ; categoría de la MadCup.
- Autoría de las imágenes de equipación (se acreditan a Xbuyer Team Academy).
- Sedes de Madrid y Barcelona 2027; campo de la edición de Barcelona; cifras de ediciones anteriores.
- Yellow Cup: programa con fechas correctas, lugar del acto inaugural y años de la G13.
- Número del registro de asociaciones.
- Fotos de los torneos de la academia (L8 Sport Murcia).
- Si la equipación de `IMG_2696` («New technical partner») es de la academia (hasta entonces no se usa).
- Los PDF oficiales de normativa siguen con el error del punto 6 (corregir en el original).
- Imágenes del túnel en 9:16 (1080 px de ancho o más) y revisión del prototipo en el móvil.

## Decisiones tomadas (no reabrir)

- Xbuyer Cup (16 de noviembre de 2026): sin Infantil femenino en ninguna edición; Barcelona con Cadete; las
  retransmisiones son por YouTube, no por la app.
- Sin sombreados en ningún sitio: ni eco detrás de los logos, ni sombras bajo los trofeos (12 de noviembre de 2026).

- El teléfono de los PDF no se publica en ningún sitio de la web.
- La rama `mejoras-noche` no se fusiona.
- Yellow Cup con su logo (lleva el escudo del Villarreal CF; autorizado el 10 de noviembre de 2026).
- MyTeamInfo para la Cup de Barcelona (6–7 de febrero de 2027); desarrollo desde el 9 de diciembre de 2026
  (`docs/propuesta-myteaminfo.md`).

## Bugs / riesgos conocidos

- Lighthouse móvil de las fichas de torneo: el logo, grande y centrado, es el LCP y da 99 (LCP simulado 1,8 s,
  dentro de «bueno»). Decidido (12 de noviembre de 2026, noche): logo grande antes que el 100; con el logo al 46 %
  daba 100, pero se veía pequeño y descentrado. Escritorio: 100.
- La preinscripción ofrece torneos que no están en Torneos 2027 (ITE Football, Mare Nostrum Cup): son opciones del
  Google Form de la organización y se envían tal cual. Si sobran, quitarlas allí y `npm run formularios`.
- Formularios propios: si la organización cambia una pregunta de un Google Form, el formulario de la web enviaría
  campos que Google ya no espera. Tras cualquier cambio: `npm run formularios`, revisar el diff y publicar.
  `npm run formularios -- --comprobar` dice si alguno ha cambiado.
- Con `no-cors`, la web no puede leer la respuesta de Google: si un formulario se cierra («ya no acepta respuestas»),
  la web seguiría diciendo «enviada». Al cerrar un formulario, quitar su enlace o volver a leerlos.
- Logos y prendas sacados de los PDF: su resolución máxima es la del PDF (213–1151 px de ancho). Si la organización
  tiene los originales: `scripts/recortar-png.mjs` y después `node scripts/logos-torneos.mjs` (revisar si hace falta
  versión para fondo oscuro o claro y añadirla en VERSIONES).

## Ideas

- Paso en GitHub Actions que ejecute `npm run formularios -- --comprobar` cada día y avise si un formulario cambia.
- Túnel 3D/imágenes en `/cup/` (decidir si sustituye a la portada o va debajo) con el crédito «Imagen generada con IA».
- Traducciones a catalán e inglés cuando la organización las pase.

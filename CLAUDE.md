# Web de Xbuyer Team Academy

Web estática en Astro (https://xbuyerteamacademy.com): **Xbuyer Team Academy** (una selección de fútbol base que se
forma para cada torneo, no una escuela) y la **Xbuyer Cup**, el torneo que organiza.

- **Este archivo: solo reglas.** Arquitectura actual en `SNAPSHOT.md`; pendientes, bugs, ideas y por dónde seguir
  (bloque «RESUME HERE») en `BACKLOG.md`. Producto en `PRODUCT.md`; comandos, contenido y fotos en `README.md`.
  Al terminar una sesión, actualiza los tres.

Dirección visual «cartel plano y ruidoso» (`.taste-skill/direction.json`, fuera de git): colores planos (azul
#1863B8, amarillo #FFED00, marino #0C0433), Barlow Condensed 700 + Barlow, corte diagonal XB. Skills del proyecto:
`design-taste-frontend`, `impeccable`, `emil-design-eng`.

## Reglas

- **Ningún `[pendiente]` visible en producción.** Todo texto sale de `contenido/textos.md` o de los archivos de
  `src/data/` (nada escrito en las plantillas); lo que falta se marca `[pendiente: …]` / `pendiente()` y
  `npm run build` lo oculta y lo lista. Si llega al HTML, la build falla. Nada se inventa.
- **Fotos con crédito visible** (`autor` y `alt` obligatorios en `src/data/fotos.json`), sin metadatos y a 2400px
  como máximo. **Sin primeros planos de niños reconocibles sin autorización**: van a `contenido/fotos/revisar/` y no
  se publican. Nunca fotos de bancos de imágenes.
- `contenido/fotos/`, `contenido/torneos-2027/`, `contenido/cup-ediciones/` y `contenido/normativa/` están fuera de
  git (el repositorio es público y traen fotos de menores). Lo que se publica se copia optimizado a `src/`.
- **El nombre de la asociación** (Associació Esportiva Xbuyer 2026) **solo en el pie y en las páginas legales**.
- **Solo castellano.** `/ca/` y `/en/` están declarados, pero no se publica ninguna traducción hasta que la
  organización la pase.
- **El teléfono de los PDF no se publica** en ningún sitio de la web.
- **Sin precios en la web** (decisión de la organización, 13/11/2026): `mostrarPrecios = false` en `src/data/precios.ts`.
  Los importes se quedan en `src/data/` (torneos 2027 y ropa opcional) pero no sale ningún «€» en la build (ni en la
  descripción ni en los datos estructurados). Tras cada build: `grep -rl "€" dist` sin resultados.
- **`/privacidad/` y `/soporte/` los usa la app.** Sus textos vienen de `src/data/legal/legal.json`, que sube el
  proyecto de la app: no se editan a mano. Lo propio de la web va en `src/data/privacidad-web.ts`.
- **Formularios de inscripción:** nunca envíos de prueba a los Google Forms reales. Su estructura se lee con
  `npm run formularios` (solo lectura); tras cualquier cambio de un formulario o enlace, vuelve a leerlos. Vale para
  todos: torneos 2027, preinscripción y Xbuyer Cup (Madrid y Barcelona). Para probar el envío, intercepta `fetch` en
  el navegador (sin red hacia Google) y revisa los `entry.*`.
- **Xbuyer Cup (confirmado por la organización):** sin Infantil femenino en ninguna edición y con Cadete en Barcelona.
  Las retransmisiones son por YouTube, nunca «a través de la app»; sin enlace al canal hasta tener su URL.
  Las respuestas tienen que seguir llegando al Google Form y a su hoja de cálculo.
- **Logos de torneos sin recuadro:** PNG transparente sin halo, legible sobre amarillo y sobre azul o marino. Tras
  cambiar uno, `node scripts/logos-torneos.mjs` y revisarlo sobre los dos fondos en móvil y escritorio.
- **App oficial (en las tiendas desde el 27/11/2026, `cup.app.publicada: true`):** cada mención de la app lleva los
  botones de App Store y Google Play con los enlaces de `cup.app`; comprobar que responden antes de cambiarlos. Con
  `publicada: false` vuelve «En construcción» sin enlaces (`AppEnConstruccion.astro`). **Excepto las páginas legales**
  (`/privacidad/`, `/aviso-legal/`, `/soporte/`): ahí no va ni lo uno ni lo otro.
- **Alergias o intolerancias (datos de salud):** solo se envían al Google Form con la casilla de consentimiento
  marcada (`FormularioInscripcion.astro`). No quitar esa comprobación: la política de privacidad la promete.
- Movimiento: siempre con alternativa para `prefers-reduced-motion`, sin bloquear el hilo principal ni penalizar el
  LCP; nada de librerías pesadas en páginas que no las necesitan. Las animaciones de una misma pantalla no compiten:
  van una detrás de otra. Lighthouse no puede bajar.
- **Sin sombreados:** ni sombras, ni copias o ecos detrás de los logos, ni fondos blancos detrás de PNG transparentes.
  Estética plana.
- **MyTeamInfo (`/myteaminfo/`, `src/lib/portal/`):** portal de equipos de la app. Datos de menores (nombre completo, fecha de nacimiento,
  documento) y de responsables (correo, teléfono) **solo en Supabase, nunca en este repositorio, en datos de ejemplo, capturas ni
  logs**; los tests y el simulacro usan datos inventados. Todo texto de usuario con `textContent`, nunca `innerHTML`. No se publica
  sin la aprobación de la política de privacidad por la organización y el OK de Adam.
- **Cada push a `main` despliega la web oficial.** Trabaja en ramas; fusiona solo con el visto bueno. La rama
  `mejoras-noche` no se fusiona nunca.

## Cómo revisar

- `npm run build` (producción, lista lo ocultado) y `npm run borradores` (con las marcas visibles, `dist-borradores/`).
- En el móvil: `python3 -m http.server 4330 --bind 0.0.0.0 --directory dist-borradores` y
  `http://<IP del Mac>:4330/`.
- Capturas: `CHROME_PATH=~/Library/Caches/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-mac-arm64/chrome-headless-shell node .claude/skills/design-taste-frontend/scripts/inspect.mjs <url> --out .taste-skill/<carpeta> --widths 1440,390`.
